'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useWallet, short } from '../../components/Wallet';
import { Ring } from '../../components/Composition';
import { publicClient } from '../../../lib/client';
import { tokenAbi, stakedAbi, bondAbi } from '../../../lib/contracts';
import { useBaskets, fmt } from '../../../lib/amphora';
import { runSteps, friendly } from '../../../lib/tx';
import { EXPLORER } from '../../../lib/chain';

const MAX_SCAN = 300n;

async function readPositions(baskets, address) {
  const c = publicClient();
  const r = (a, abi, fn, args = []) => c.readContract({ address: a, abi, functionName: fn, args });
  return Promise.all(
    baskets.map(async (b) => {
      const { token, staked, bond } = b.live;
      const [held, stakedBal, nextId] = await Promise.all([
        r(token, tokenAbi, 'balanceOf', [address]),
        r(staked, stakedAbi, 'balanceOf', [address]),
        r(bond, bondAbi, 'nextId'),
      ]);
      const last = nextId - 1n;
      const from = last > MAX_SCAN ? last - MAX_SCAN + 1n : 1n;
      const ids = [];
      for (let id = from; id <= last; id++) ids.push(id);
      const owners = await Promise.all(ids.map((id) => r(bond, bondAbi, 'ownerOf', [id]).catch(() => null)));
      const mine = ids.filter((_, i) => owners[i]?.toLowerCase() === address.toLowerCase());
      const bonds = await Promise.all(
        mine.map(async (id) => {
          const [pos, claimable] = await Promise.all([r(bond, bondAbi, 'positions', [id]), r(bond, bondAbi, 'claimable', [id])]);
          return { id, end: Number(pos[3]), claimable };
        }),
      );
      return { basket: b, held, stakedBal, bonds };
    }),
  );
}

export default function Portfolio() {
  const { address, connect, error, getWalletClient } = useWallet();
  const { baskets, loading, onchain } = useBaskets();
  const [rows, setRows] = useState(null);
  const [status, setStatus] = useState(null);

  const load = useCallback(async () => {
    if (!onchain || !address || loading) return;
    try {
      setRows(await readPositions(baskets, address));
    } catch {
      setStatus({ kind: 'err', text: 'Could not reach Robinhood Chain. Try again in a moment.' });
    }
  }, [onchain, address, baskets, loading]);

  useEffect(() => {
    load();
  }, [load]);

  async function claim(b, id) {
    setStatus({ kind: 'info', text: 'Confirm the claim in your wallet.' });
    try {
      const wallet = await getWalletClient();
      const [hash] = await runSteps(wallet, [{ label: 'Claim', address: b.live.bond, abi: bondAbi, functionName: 'claim', args: [id] }]);
      setStatus({ kind: 'ok', text: 'Claimed.', hash });
      await load();
    } catch (e) {
      setStatus({ kind: 'err', text: friendly(e) });
    }
  }

  if (!address) {
    return (
      <div className="empty spot">
        <Ring legs={[{ name: 'Empty', kind: 'Cash', weight: 100, color: 'var(--rule)' }]} value="0" caption="POSITIONS" size={150} label="Empty portfolio" />
        <div>
          <h2>Connect to see your baskets.</h2>
          <p>Your basket tokens, staked positions and bonds all show up here once your wallet is connected.</p>
          <button type="button" className="ab-btn" onClick={connect}>Connect wallet</button>
          {error && <p className="err" style={{ marginTop: 12 }}>{error}</p>}
        </div>
      </div>
    );
  }

  const held = (rows || []).filter((r) => r.held > 0n || r.stakedBal > 0n || r.bonds.length > 0);

  if (!onchain || (rows && held.length === 0)) {
    return (
      <div className="empty spot">
        <Ring legs={[{ name: 'Empty', kind: 'Cash', weight: 100, color: 'var(--rule)' }]} value="0" caption="POSITIONS" size={150} label="Empty portfolio" />
        <div>
          <span className="chip mono">{short(address)}</span>
          <h2>No positions yet.</h2>
          <p>Pick a basket to mint, stake or bond. Every position you open will be listed here with its vesting and rewards.</p>
          <Link href="/explore" className="ab-btn">Browse baskets</Link>
        </div>
      </div>
    );
  }

  if (!rows) return <p className="note">Reading your positions from Robinhood Chain…</p>;

  return (
    <>
      <span className="chip mono" style={{ marginBottom: 16 }}>{short(address)}</span>
      <table className="ltable" style={{ marginBottom: 40 }}>
        <thead>
          <tr><th>Basket</th><th>Held</th><th>Staked</th><th>Bonds</th></tr>
        </thead>
        <tbody>
          {held.map(({ basket: b, held: h, stakedBal, bonds }) => (
            <tr key={b.slug}>
              <td><Link href={`/basket/${b.slug}`}>{b.name} <span className="tk">{b.ticker}</span></Link></td>
              <td>{fmt(h, 4)}</td>
              <td>{fmt(stakedBal, 4)}</td>
              <td>{bonds.length}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {held.some((r) => r.bonds.length) && (
        <>
          <h2 className="sub-h">Bonds</h2>
          <table className="ltable">
            <thead>
              <tr><th>Bond</th><th>Fully vested</th><th>Claimable now</th><th /></tr>
            </thead>
            <tbody>
              {held.flatMap(({ basket: b, bonds }) =>
                bonds.map((x) => (
                  <tr key={`${b.slug}-${x.id}`}>
                    <td>{b.ticker} #{x.id.toString()}</td>
                    <td>{new Date(x.end * 1000).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td>{fmt(x.claimable, 4)} s{b.ticker.slice(1)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button type="button" className="add" onClick={() => claim(b, x.id)} disabled={x.claimable === 0n}>Claim</button>
                    </td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </>
      )}
      {status && (
        <p className={status.kind === 'err' ? 'err' : 'note'} role="status" style={{ marginTop: 16 }}>
          {status.text}{' '}
          {status.hash && <a href={`${EXPLORER}/tx/${status.hash}`} target="_blank" rel="noreferrer">View transaction ↗</a>}
        </p>
      )}
    </>
  );
}
