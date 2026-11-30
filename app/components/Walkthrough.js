'use client';

import { useState } from 'react';

const STEPS = [
  {
    key: 'Mint',
    title: 'You pour in one asset',
    text: 'Send a supported asset and get one basket token back. You never open each position yourself.',
    you: 'Send ETH or a stable, receive one basket token',
    basket: 'Spreads your deposit across its positions at their set weights',
    rows: [
      ['var(--ink)', 'Your wallet', '1 basket token'],
      ['var(--terracotta)', 'Stock token position', 'Filled'],
      ['var(--slate)', 'Pool liquidity position', 'Filled'],
      ['var(--ochre)', 'Lending vault position', 'Filled'],
    ],
  },
  {
    key: 'Hold',
    title: 'It keeps its shape',
    text: 'Hold the token and the basket stays near its weights. Rebalancing runs against the reserve, not through you.',
    you: 'Hold it, send it, or stake it for issuance every eight hours',
    basket: 'Fills light positions and drains heavy ones back toward target',
    rows: [
      ['var(--ink)', 'Your wallet', '1 basket token'],
      ['var(--terracotta)', 'Weights', 'Near target'],
      ['var(--olive)', 'Staking', 'Your choice'],
      ['var(--ochre)', 'Issuance', 'Every 8 hours'],
    ],
  },
  {
    key: 'Bond',
    title: 'Or lock in for more',
    text: 'A bond pays into the reserve now and releases discounted tokens to you over time. They stay staked while they vest.',
    you: 'Pay now and pick a vesting period',
    basket: 'Adds your payment to the reserve that backs every holder',
    rows: [
      ['var(--ink)', 'Your bond', 'Vesting'],
      ['var(--terracotta)', 'Reserve', 'Grows'],
      ['var(--olive)', 'Your tokens', 'Staked while vesting'],
      ['var(--slate)', 'Release', 'Straight line'],
    ],
  },
];

export default function Walkthrough() {
  const [i, setI] = useState(0);
  const s = STEPS[i];
  return (
    <div className="walk reveal">
      <div className="walk-tabs" role="tablist" aria-label="Walkthrough steps" style={{ '--at': i }}>
        <span className="walk-ind" aria-hidden="true" />
        {STEPS.map((t, n) => (
          <button key={t.key} role="tab" aria-selected={n === i} className={n === i ? 'on' : ''} onClick={() => setI(n)}>
            0{n + 1} {t.key}
          </button>
        ))}
      </div>
      <div className="walk-body walk-swap" key={s.key} role="tabpanel">
        <div className="walk-copy">
          <h3>{s.title}</h3>
          <p>{s.text}</p>
          <div className="walk-pair">
            <div><span className="eyebrow">You do</span><p>{s.you}</p></div>
            <div><span className="eyebrow">Basket does</span><p>{s.basket}</p></div>
          </div>
        </div>
        <div className="walk-card">
          <header className="mono"><span>Example basket</span><b><i className="live-dot" />{s.key}</b></header>
          <ul>
            {s.rows.map(([c, k, v], n) => (
              <li key={k} style={{ '--i': n }}><span><i style={{ background: c }} />{k}</span><b>{v}</b></li>
            ))}
          </ul>
          <small>Illustrative only. Nothing here shows past or expected performance.</small>
        </div>
      </div>
    </div>
  );
}
