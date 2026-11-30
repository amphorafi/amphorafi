'use client';

import { useState } from 'react';
import { legColor } from '../baskets';
import { CountUp } from './Motion';

// The hero figure: an amphora whose body is filled band by band with a basket's legs.
// Band heights follow the basket's weights, so the drawing is the basket.
const BODY =
  'M160 70L160 128C102 142 64 184 64 240C64 322 132 396 172 434L228 434C268 396 336 322 336 240C336 184 298 142 240 128L240 70Z';
const TOP = 150;
const BOTTOM = 434;

export default function Vessel({ basket }) {
  const [hover, setHover] = useState(-1);
  const legs = basket.legs.map((l, i) => ({ ...l, color: legColor(l, i) }));
  const total = legs.reduce((s, l) => s + l.weight, 0) || 1;

  let y = BOTTOM;
  const bands = legs.map((l, i) => {
    const h = ((BOTTOM - TOP) * l.weight) / total;
    y -= h;
    return { ...l, i, y, h };
  });

  return (
    <div className="vessel-in">
      <div className={`vessel-fig${hover >= 0 ? ' hovering' : ''}`} data-speed="-0.05">
        <span className="vessel-halo" aria-hidden="true" />
        <svg viewBox="0 0 400 480" role="img" aria-label={`${basket.ticker} drawn as a vessel, filled by weight`}>
          <defs>
            <clipPath id="vessel-body"><path d={BODY} /></clipPath>
            <linearGradient id="vessel-shade" x1="0" x2="1">
              <stop offset="0" stopColor="#000" stopOpacity="0.35" />
              <stop offset="0.45" stopColor="#000" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity="0.4" />
            </linearGradient>
          </defs>

          {legs.slice(0, 3).map((l, i) => (
            <rect key={i} className="drop" x="193" y="10" width="14" height="14" rx="3" fill={l.color} />
          ))}

          <g fill="none" stroke="var(--terracotta)" strokeWidth="9" strokeLinecap="round">
            <path d="M160 90C118 82 96 106 104 178" />
            <path d="M240 90C282 82 304 106 296 178" />
          </g>

          <path d={BODY} fill="var(--grout)" />
          <g clipPath="url(#vessel-body)">
            <g className="fill">
              {bands.map((b) => (
                <rect
                  key={b.i}
                  className={`band${hover === b.i ? ' on' : ''}`}
                  x="40"
                  y={b.y}
                  width="320"
                  height={b.h + 0.5}
                  fill={b.color}
                  onMouseEnter={() => setHover(b.i)}
                  onMouseLeave={() => setHover(-1)}
                />
              ))}
              {bands.slice(0, -1).map((b) => (
                <line key={`s${b.i}`} x1="40" x2="360" y1={b.y} y2={b.y} stroke="var(--paper)" strokeWidth="3" />
              ))}
            </g>
            <rect x="40" y="60" width="320" height="380" fill="url(#vessel-shade)" pointerEvents="none" />
            <g fill="var(--paper)" opacity="0.55" pointerEvents="none">
              {Array.from({ length: 21 }).map((_, i) => (
                <rect key={i} x={70 + i * 13} y="186" width="6" height="6" transform={`rotate(45 ${73 + i * 13} 189)`} />
              ))}
            </g>
          </g>
          <path d={BODY} fill="none" stroke="rgba(239,229,211,0.28)" strokeWidth="1.5" />
          <rect x="146" y="54" width="108" height="20" rx="6" fill="var(--terracotta)" />
          <rect x="168" y="432" width="64" height="12" fill="var(--terracotta)" />
          <rect x="150" y="444" width="100" height="18" rx="4" fill="var(--terracotta)" />
        </svg>
      </div>

      <div className="vessel-side">
        <span className="eyebrow">Inside {basket.ticker}</span>
        <h2>One token on the outside. <em>Every position on the inside.</em></h2>
        <p>Each band is one position, drawn at its set weight. You hold the vessel, the basket keeps what is in it.</p>
        <ul className="legs">
          {legs.map((l, i) => (
            <li key={l.name} style={{ '--i': i }} className={hover === i ? 'on' : ''} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(-1)}>
              <span className="sw" style={{ background: l.color }} />
              <span className="nm">{l.name}<small>{l.kind}</small></span>
              <span className="wt"><CountUp value={l.weight} suffix="%" /></span>
            </li>
          ))}
        </ul>
        <p className="legs-foot">Target weights set when the basket opens. Rebalancing runs against the reserve.</p>
      </div>
    </div>
  );
}
