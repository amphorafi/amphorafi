'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { parseUnits } from 'viem';
import { useWallet } from '../../../components/Wallet';
import { publicClient } from '../../../../lib/client';
import { WETH, wethAbi, tokenAbi, stakedAbi } from '../../../../lib/contracts';
import { quote, steps as buildSteps } from '../../../../lib/orders';
import { runSteps, friendly } from '../../../../lib/tx';
import { fmt } from '../../../../lib/amphora';
import { EXPLORER } from '../../../../lib/chain';

const TABS = ['Mint', 'Stake', 'Bond', 'Exit'];
const DAY = 86400;

const RULES = {
  Mint: 'Above the gate, new tokens are issued at the 30 minute average price and your ETH joins the treasury. Otherwise the order swaps through the pool.',
  Stake: 'Staked units stay one for one with the token and grow at each eight hour mark.',
  Bond: 'Pay now at a discount set by your term. Your tokens are staked from day one and release in a straight line.',
  Exit: 'Below the gate, tokens burn against the treasury at backing. Otherwise the order swaps through the pool.',
};

function useBalances(live, address) {
  const [b, setB] = useState(null);
  const load = useCallback(async () => {
    if (!live || !address) return setB(null);
    const c = publicClient();
    const r = (addr, abi, fn, args) => c.readContract({ address: addr, abi, functionName: fn, args });
    const [eth, weth, token, staked, wethCore, wethBond, tokenCore, tokenStaked] = await Promise.all([
      c.getBalance({ address }),
      r(WETH, wethAbi, 'balanceOf', [address]),
      r(live.token, tokenAbi, 'balanceOf', [address]),
      r(live.staked, stakedAbi, 'balanceOf', [address]),
      r(WETH, wethAbi, 'allowance', [address, live.core]),
      r(WETH, wethAbi, 'allowance', [address, live.bond]),
      r(live.token, tokenAbi, 'allowance', [address, live.core]),
      r(live.token, tokenAbi, 'allowance', [address, live.staked]),
    ]);
    setB({ eth, weth, token, staked, allowances: { wethCore, wethBond, tokenCore, tokenStaked } });
  }, [live, address]);
  useEffect(() => {
    load().catch(() => setB(null));
  }, [load]);
  return [b, load];
}

export default function ActionPanel({ basket, onDone, onchain }) {
  const { address, connect, getWalletClient, error: walletError } = useWallet();
  const live = onchain ? basket.live : null;
  const sym = basket.ticker;
  const [tab, setTab] = useState(live && !live.active ? 'Bond' : 'Mint');
  const [mode, setMode] = useState('Stake');
  const [pay, setPay] = useState('ETH');
  const [amount, setAmount] = useState('');
  const [termDays, setTermDays] = useState(30);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [balances, reloadBalances] = useBalances(live, address);

  const terms = useMemo(() => {
    if (!live) return [7, 30, 60, 90];
    const lo = Number(live.config.minBondTerm) / DAY;
    const hi = Number(live.config.maxBondTerm) / DAY;
    return [...new Set([lo, Math.round((lo + hi) / 3), Math.round((2 * (lo + hi)) / 3), hi])].filter((d) => d >= lo && d <= hi);
  }, [live]);

  const paysAsset = tab === 'Mint' || tab === 'Bond';
  const unit = paysAsset ? pay : tab === 'Stake' && mode === 'Unstake' ? `s${basket.symbol || sym.slice(1)}` : sym;
  let wei = 0n;
  let invalid = false;
  try {
    wei = amount ? parseUnits(amount, 18) : 0n;
  } catch {
    invalid = true;
  }
  if (amount && wei <= 0n) invalid = true;

  const available = !balances
    ? null
    : paysAsset
      ? pay === 'ETH' ? balances.eth : balances.weth
      : tab === 'Stake' && mode === 'Unstake' ? balances.staked : balances.token;
  const tooMuch = available !== null && wei > available;
  const q = live && wei > 0n && !invalid ? quote(tab, wei, live, termDays * DAY) : null;

  async function submit() {
    if (!q || q.blocked || invalid || tooMuch) return;
    setBusy(true);
    setStatus({ kind: 'info', text: 'Opening your wallet…' });
    try {
      const wallet = await getWalletClient();
      const list = buildSteps({
        tab, mode, pay, amount: wei, minOut: q.minOut, termSeconds: termDays * DAY,
        live, account: address, allowances: balances.allowances,
      });
      const hashes = await runSteps(wallet, list, (i, n, label, hash) => {
        setStatus({ kind: 'info', text: hash ? `${label} sent. Waiting for the block (${i + 1} of ${n})…` : `Confirm ${label.toLowerCase()} in your wallet (${i + 1} of ${n}).` });
      });
      setStatus({ kind: 'ok', text: 'Done.', hash: hashes[hashes.length - 1] });
      setAmount('');
      await Promise.all([reloadBalances(), onDone?.()]);
    } catch (e) {
      setStatus({ kind: 'err', text: friendly(e) });
    } finally {
      setBusy(false);
    }
  }

  const label = tab === 'Stake' ? mode : tab;

  return (
    <aside className="ap" aria-label={`Take part in ${sym}`}>
      <div className="ap-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => { setTab(t); setStatus(null); }}>
            {t}
          </button>
        ))}
      </div>
      <div className="ap-body">
        {tab === 'Stake' && (
          <div className="seg" style={{ gridTemplateColumns: '1fr 1fr' }}>
            {['Stake', 'Unstake'].map((m) => (
              <button key={m} type="button" className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>{m}</button>
            ))}
          </div>
        )}

        <div className="field">
          <label htmlFor="amt">{tab === 'Exit' ? 'You sell' : tab === 'Stake' ? `You ${mode.toLowerCase()}` : 'You pay'}</label>
          <div className="input">
            <input id="amt" inputMode="decimal" placeholder="0.0" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} aria-invalid={invalid || tooMuch} />
            {paysAsset ? (
              <select aria-label="Pay with" value={pay} onChange={(e) => setPay(e.target.value)} style={{ flex: 'none', borderLeft: '1px solid var(--rule)' }}>
                <option>ETH</option>
                <option>WETH</option>
              </select>
            ) : (
              <span className="unit">{unit}</span>
            )}
          </div>
          {available !== null && (
            <span className="note">
              Balance {fmt(available, 6)} {unit}{' '}
              <button type="button" className="linkish" onClick={() => setAmount(fmt(available, 18).replace(/,/g, ''))}>Max</button>
            </span>
          )}
          {invalid && <span className="err">Enter an amount above zero.</span>}
          {tooMuch && <span className="err">That is more than your balance.</span>}
        </div>

        {tab === 'Bond' && (
          <div className="field">
            <span className="lbl">Vesting term</span>
            <div className="seg" style={{ gridTemplateColumns: `repeat(${terms.length}, 1fr)` }}>
              {terms.map((d) => (
                <button key={d} type="button" className={termDays === d ? 'on' : ''} onClick={() => setTermDays(d)}>{d} days</button>
              ))}
            </div>
          </div>
        )}

        {q && !q.blocked && (
          <dl className="quote">
            <div><dt>You receive about</dt><dd>{fmt(q.out, 4)} {q.inKind ? 'WETH in value' : tab === 'Exit' ? 'WETH' : tab === 'Stake' && mode === 'Unstake' ? sym : tab === 'Stake' ? `s${sym.slice(1)}` : sym}</dd></div>
            {tab !== 'Stake' && <div><dt>Route</dt><dd>{tab === 'Bond' ? `${Number(q.discountBps) / 100}% bond discount` : q.primary ? 'Issued at the gate' : 'Through the pool'}</dd></div>}
            {tab !== 'Stake' && <div><dt>At least</dt><dd>{fmt(q.minOut, 4)}</dd></div>}
          </dl>
        )}
        {q?.inKind && <p className="note">Paid as a slice of the treasury: WETH plus the stock tokens it holds, in proportion.</p>}
        {q?.blocked && <p className="err">{q.blocked}</p>}
        {!q && <p className="note">{RULES[tab]}</p>}

        {!address ? (
          <button type="button" className="ab-btn" style={{ width: '100%', justifyContent: 'center', padding: 14 }} onClick={connect}>Connect wallet</button>
        ) : !live ? (
          <button type="button" className="cta-off" disabled>{label} opening soon</button>
        ) : (
          <button
            type="button"
            className="ab-btn"
            style={{ width: '100%', justifyContent: 'center', padding: 14 }}
            onClick={submit}
            disabled={busy || !q || Boolean(q?.blocked) || invalid || tooMuch}
          >
            {busy ? 'Working…' : `${label} ${sym}`}
          </button>
        )}
        {status && (
          <p className={status.kind === 'err' ? 'err' : 'note'} role="status">
            {status.text}{' '}
            {status.hash && <a href={`${EXPLORER}/tx/${status.hash}`} target="_blank" rel="noreferrer">View transaction ↗</a>}
          </p>
        )}
        {walletError && <span className="err">{walletError}</span>}
        <p className="note">Your wallet asks you to confirm every step. Amphora never holds your keys.</p>
      </div>
    </aside>
  );
}
