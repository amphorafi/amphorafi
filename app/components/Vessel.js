'use client';

import { useState } from 'react';
import { legColor } from '../baskets';
import { CountUp } from './Motion';
import { VesselSvg } from './Composition';

// The hero figure: the $AMP basket drawn as a vessel, with its legend.

export default function Vessel({ basket }) {
  const [hover, setHover] = useState(-1);
  const legs = basket.legs.map((l, i) => ({ ...l, color: legColor(l, i) }));
  return (
    <div className="vessel-in">
      <div className={`vessel-fig${hover >= 0 ? ' hovering' : ''}`} data-speed="-0.05">
        <span className="vessel-halo" aria-hidden="true" />
        <VesselSvg legs={legs} hover={hover} onHover={setHover} drops label={`${basket.ticker} drawn as a vessel, filled by weight`} />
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
