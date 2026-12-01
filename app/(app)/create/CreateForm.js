'use client';

import Link from 'next/link';
import { useState } from 'react';
import { parseUnits } from 'viem';
import { SHAPE_NAMES, legColor, ASSETS as ALL_ASSETS, ASSET_GROUPS, getAsset } from '../../baskets';
import { VesselSvg, colored } from '../../components/Composition';
import { useWallet } from '../../components/Wallet';
import { ONCHAIN, FACTORY, VAULTS, STOCKS, legAddress, factoryAbi, legListAbi } from '../../../lib/contracts';
import { publicClient } from '../../../lib/client';
import { runSteps, friendly } from '../../../lib/tx';
import { EXPLORER } from '../../../lib/chain';

// With the factory set, only assets with an address (a WETH vault or a stock token) can be placed in a basket.
const ASSETS = ONCHAIN ? ALL_ASSETS.filter((a) => legAddress(a.sym)) : ALL_ASSETS;
const ZERO = '0x0000000000000000000000000000000000000000';
const DAY = 86400;
const RULES = {
  mintPremiumBps: 500,
  burnDiscountBps: 500,
  expansionBps: 30,
  creatorBps: 1000,
  feeBps: 0,
  bondLiquidityBps: 5000,
  maxBondDiscountBps: 1000,
  fillBonusBps: 30,
  maxBondTerm: 90 * DAY,
  minBondTerm: 7 * DAY,
};

const SHAPES = [
  { id: 'single', hint: 'One position' },
  { id: 'weighted', hint: 'Up to seven legs' },
  { id: 'grouped', hint: 'Two groups' },
  { id: 'cash', hint: 'Cash plus vaults' },
];
const MAX_LEGS = { single: 1, weighted: 7, grouped: 2, cash: 4 };
const START = [
  { sym: 'KNTQ', weight: 30 },
  { sym: 'MONTRA', weight: 30 },
];

function asLeg(l) {
  const a = getAsset(l.sym);
  return { name: a ? (a.name === a.sym ? a.sym : `${a.sym} · ${a.name}`) : '', kind: a ? a.kind : 'Token', weight: Number(l.weight) || 0 };
}

/// Leg arguments for the factory. Vaults go in as they are; each stock token takes the price source the
/// factory's leg list holds for it.
async function buildLegs(legs) {
  const stocks = legs.filter((l) => STOCKS[l.sym] && !VAULTS[l.sym]);
  let rates = {};
  if (stocks.length) {
    const c = publicClient();
    const list = await c.readContract({ address: FACTORY, abi: factoryAbi, functionName: 'legList' });
    const found = await Promise.all(
      stocks.map((l) => c.readContract({ address: list, abi: legListAbi, functionName: 'rateOf', args: [STOCKS[l.sym]] })),
    );
    stocks.forEach((l, i) => {
      rates[l.sym] = found[i];
    });
    const missing = stocks.filter((l) => rates[l.sym] === ZERO).map((l) => l.sym);
    if (missing.length) throw new Error(`${missing.join(', ')} cannot join a basket yet.`);
  }
  return legs.map((l) => ({
    token: legAddress(l.sym),
    rate: rates[l.sym] || ZERO,
    weightBps: Number(l.weight) * 100,
  }));
}

export default function CreateForm() {
  const { address, connect, getWalletClient } = useWallet();
  const [name, setName] = useState('');
  const [ticker, setTicker] = useState('');
  const [shape, setShape] = useState('weighted');
  const [legs, setLegs] = useState(ONCHAIN ? [] : START);
  const [reserve, setReserve] = useState(ONCHAIN ? 100 : 40);
  const [startPrice, setStartPrice] = useState('0.0001');
  const [checked, setChecked] = useState(false);
  const [deploy, setDeploy] = useState(null);

  const reserveLabel = ONCHAIN ? 'Cash in treasury' : 'Basket token in reserve';
  const allLegs = [...legs.map(asLeg), { name: reserveLabel, kind: ONCHAIN ? 'Cash' : 'Reserve', weight: Number(reserve) || 0 }];
  const total = allLegs.reduce((s, l) => s + (Number(l.weight) || 0), 0);
  const max = MAX_LEGS[shape];

  const errors = {};
  if (!name.trim()) errors.name = 'Give the basket a name.';
  if (!/^[A-Z]{2,6}$/.test(ticker)) errors.ticker = 'Use 2 to 6 capital letters.';
  const syms = legs.map((l) => l.sym);
  if (syms.some((s) => !s)) errors.legs = 'Pick an asset for every position.';
  if (new Set(syms).size !== syms.length) errors.legs = 'Each asset can only appear once.';
  const overLimit = legs.length > max;
  if (overLimit) errors.limit = `${SHAPE_NAMES[shape]} holds ${max} position${max > 1 ? 's' : ''}. Remove ${legs.length - max} to continue.`;
  if (total !== 100) errors.total = `Weights add up to ${total}%. They need to reach 100%.`;
  if (ONCHAIN && legs.some((l) => !(Number(l.weight) > 0))) errors.legs = 'Every position needs a weight above zero.';
  let priceWei = 0n;
  try {
    priceWei = parseUnits(startPrice || '0', 18);
  } catch {
    priceWei = 0n;
  }
  if (ONCHAIN && priceWei <= 0n) errors.price = 'Set a starting price above zero.';
  const ok = Object.keys(errors).length === 0;

  async function deployBasket() {
    setChecked(true);
    if (!ok) return;
    setDeploy({ kind: 'info', text: 'Confirm the deploy in your wallet.' });
    try {
      const legsArg = await buildLegs(legs);
      const wallet = await getWalletClient();
      const [hash] = await runSteps(wallet, [{
        label: 'Deploy',
        address: FACTORY,
        abi: factoryAbi,
        functionName: 'createBasket',
        args: [name.trim(), ticker, legsArg, { ...RULES, initialPrice: priceWei }],
      }]);
      setDeploy({ kind: 'ok', text: `$${ticker} is deployed. Its first bond opens the market.`, hash, slug: ticker.toLowerCase() });
    } catch (e) {
      setDeploy({ kind: 'err', text: friendly(e) });
    }
  }

  const update = (i, key, value) => {
    setChecked(false);
    setLegs((prev) => prev.map((l, k) => (k === i ? { ...l, [key]: value } : l)));
  };

  return (
    <div className="cr">
      <form onSubmit={(e) => { e.preventDefault(); setChecked(true); }} noValidate>
        <section className="cr-sec panel">
          <h2><span>01</span>Name it</h2>
          <div className="row2">
            <div className="field">
              <label htmlFor="bname">Basket name</label>
              <div className="input"><input id="bname" value={name} placeholder="Compute leaders" onChange={(e) => { setName(e.target.value); setChecked(false); }} /></div>
              {checked && errors.name && <span className="err">{errors.name}</span>}
            </div>
            <div className="field">
              <label htmlFor="bticker">Ticker</label>
              <div className="input">
                <span className="unit unit-pre">$</span>
                <input id="bticker" value={ticker} placeholder="CMPT" maxLength={6} onChange={(e) => { setTicker(e.target.value.toUpperCase().replace(/[^A-Z]/g, '')); setChecked(false); }} />
              </div>
              {checked && errors.ticker && <span className="err">{errors.ticker}</span>}
            </div>
          </div>
        </section>

        <section className="cr-sec panel">
          <h2><span>02</span>Pick a shape</h2>
          <div className="shapes" role="radiogroup" aria-label="Basket shape">
            {SHAPES.map((s) => (
              <button key={s.id} type="button" role="radio" aria-checked={shape === s.id} className={shape === s.id ? 'on' : ''} onClick={() => { setShape(s.id); setChecked(false); }}>
                <b>{SHAPE_NAMES[s.id]}</b>
                <small>{s.hint}</small>
              </button>
            ))}
          </div>
        </section>

        <section className="cr-sec panel">
          <h2><span>03</span>Set the positions</h2>
          {legs.map((l, i) => (
            <div className="leg-row" key={i}>
              <span className="sw" style={{ background: legColor(asLeg(l), i) }} />
              <div className="input">
                <select aria-label={`Position ${i + 1} asset`} value={l.sym} onChange={(e) => update(i, 'sym', e.target.value)}>
                  <option value="">Pick an asset</option>
                  {ASSET_GROUPS.map((g) => (
                    <optgroup key={g.kind} label={g.label}>
                      {ASSETS.filter((a) => a.kind === g.kind).map((a) => (
                        <option key={a.sym} value={a.sym} disabled={a.sym !== l.sym && syms.includes(a.sym)}>
                          {a.name === a.sym ? a.sym : `${a.sym} · ${a.name}`}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <div className="input">
                <input aria-label={`Position ${i + 1} weight`} inputMode="numeric" value={l.weight} onChange={(e) => update(i, 'weight', e.target.value.replace(/\D/g, '').slice(0, 3))} />
                <span className="unit">%</span>
              </div>
              <button type="button" className="x" aria-label={`Remove position ${i + 1}`} onClick={() => { setLegs((p) => p.filter((_, k) => k !== i)); setChecked(false); }} disabled={!ONCHAIN && legs.length === 1}>×</button>
            </div>
          ))}
          {legs.length < max && ASSETS.some((a) => !syms.includes(a.sym)) && (
            <button
              type="button"
              className="add"
              onClick={() => {
                const next = ASSETS.find((a) => !syms.includes(a.sym));
                setLegs((p) => [...p, { sym: next ? next.sym : '', weight: 0 }]);
                setChecked(false);
              }}
            >
              Add position
            </button>
          )}
          {errors.limit && <span className="err">{errors.limit}</span>}
          {checked && errors.legs && <span className="err">{errors.legs}</span>}

          <div className="leg-row">
            <span className="sw" style={{ background: ONCHAIN ? legColor({ kind: 'Cash' }, legs.length) : 'var(--umber)' }} />
            <span style={{ fontSize: 14 }}>{reserveLabel}</span>
            <div className="input">
              <input aria-label="Reserve weight" inputMode="numeric" value={reserve} onChange={(e) => { setReserve(e.target.value.replace(/\D/g, '').slice(0, 3)); setChecked(false); }} />
              <span className="unit">%</span>
            </div>
            <span />
          </div>
          <div className={`sum${total !== 100 ? ' bad' : ''}`}>
            <span>Total</span>
            <span>{total}%</span>
          </div>
          {checked && errors.total && <span className="err">{errors.total}</span>}
        </section>

        {ONCHAIN && (
          <section className="cr-sec panel">
            <h2><span>04</span>Set the starting price</h2>
            <div className="row2">
              <div className="field">
                <label htmlFor="sprice">HYPE per token at the first bond</label>
                <div className="input">
                  <input id="sprice" inputMode="decimal" value={startPrice} onChange={(e) => { setStartPrice(e.target.value.replace(/[^0-9.]/g, '')); setChecked(false); }} />
                  <span className="unit">HYPE</span>
                </div>
                {checked && errors.price && <span className="err">{errors.price}</span>}
              </div>
              <p className="note" style={{ alignSelf: 'end' }}>
                Rewards 0.3% of supply every 8 hours. Creator share 10%. Bonds 7 to 90 days, up to 10% off.
              </p>
            </div>
          </section>
        )}

        <button type="submit" className="ab-btn ab-lg magnet">Review basket</button>
        {checked && ok && (
          <p className="note" style={{ marginTop: 14, color: 'var(--olive)' }}>
            Everything checks out. ${ticker} is ready to deploy.
          </p>
        )}
      </form>

      <aside className="preview panel spot" aria-label="Basket preview">
        <span className="eyebrow">Your basket</span>
        <p className="pv-name">{name.trim() || 'Untitled basket'}</p>
        <div className="pv-fig"><VesselSvg legs={allLegs} label="Your basket drawn as a vessel" /></div>
        <ul className="pv-legs">
          {colored(allLegs).map((l, i) => (
            <li key={i}>
              <span className="sw" style={{ background: l.color }} />
              <span className="pv-n">{l.name || 'Pick an asset'}</span>
              <span className="pv-w">{Number(l.weight) || 0}%</span>
            </li>
          ))}
        </ul>
        <dl>
          <div><dt>Ticker</dt><dd className="mono">${ticker || 'TICKER'}</dd></div>
          <div><dt>Shape</dt><dd>{SHAPE_NAMES[shape]}</dd></div>
          <div><dt>Positions</dt><dd>{legs.length}</dd></div>
          <div><dt>{ONCHAIN ? 'Cash in treasury' : 'Own token in reserve'}</dt><dd>{Number(reserve) || 0}%</dd></div>
        </dl>
        {!address ? (
          <button type="button" className="ab-btn ab-lg ab-full" onClick={connect}>Connect wallet</button>
        ) : ONCHAIN ? (
          <button type="button" className="ab-btn ab-lg ab-full" onClick={deployBasket} disabled={deploy?.kind === 'info'}>
            {deploy?.kind === 'info' ? 'Working…' : `Deploy $${ticker || 'TICKER'}`}
          </button>
        ) : (
          <button type="button" className="cta-off" disabled>Deploy opening soon</button>
        )}
        {deploy && (
          <p className={deploy.kind === 'err' ? 'err' : 'note'} role="status">
            {deploy.text}{' '}
            {deploy.slug && <Link href={`/basket/${deploy.slug}`}>Open it →</Link>}{' '}
            {deploy.hash && <a href={`${EXPLORER}/tx/${deploy.hash}`} target="_blank" rel="noreferrer">View transaction ↗</a>}
          </p>
        )}
        <p className="note">Rules are fixed once a basket launches. Check every weight before you deploy.</p>
      </aside>
    </div>
  );
}
