'use client';

import { useId } from 'react';
import { legColor } from '../baskets';

const BODY =
  'M160 70L160 128C102 142 64 184 64 240C64 322 132 396 172 434L228 434C268 396 336 322 336 240C336 184 298 142 240 128L240 70Z';
const TOP = 150;
const BOTTOM = 434;

export const colored = (legs) => legs.map((l, i) => ({ ...l, color: l.color || legColor(l, i) }));

// The amphora, filled band by band. Band heights follow the weights, so the drawing is the basket.
export function VesselSvg({ legs, hover = -1, onHover, drops = false, label, className = '' }) {
  const id = useId().replace(/:/g, '');
  const list = colored(legs).filter((l) => (Number(l.weight) || 0) > 0);
  const total = list.reduce((s, l) => s + Number(l.weight), 0);
  const scale = total > 0 ? (BOTTOM - TOP) / Math.max(total, 100) : 0;

  let y = BOTTOM;
  const bands = list.map((l, i) => {
    const h = Number(l.weight) * scale;
    y -= h;
    return { ...l, i, y, h };
  });

  return (
    <svg className={`vsvg ${className}`} viewBox="0 0 400 480" role="img" aria-label={label || 'Basket composition'}>
      <defs>
        <clipPath id={`b${id}`}><path d={BODY} /></clipPath>
        <linearGradient id={`s${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.38" />
          <stop offset="0.42" stopColor="#fff" stopOpacity="0.06" />
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.42" />
        </linearGradient>
      </defs>

      {drops && list.slice(0, 3).map((l, i) => (
        <rect key={i} className="drop" x="193" y="10" width="14" height="14" rx="3" fill={l.color} />
      ))}

      <g fill="none" stroke="var(--terracotta)" strokeWidth="9" strokeLinecap="round">
        <path d="M160 90C118 82 96 106 104 178" />
        <path d="M240 90C282 82 304 106 296 178" />
      </g>

      <path d={BODY} fill="var(--grout)" />
      <g clipPath={`url(#b${id})`}>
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
              onMouseEnter={onHover ? () => onHover(b.i) : undefined}
              onMouseLeave={onHover ? () => onHover(-1) : undefined}
            />
          ))}
          {bands.slice(0, -1).map((b) => (
            <rect key={`s${b.i}`} className="seam" x="40" y={b.y - 1.5} width="320" height="3" fill="var(--paper)" />
          ))}
        </g>
        <rect x="40" y="60" width="320" height="380" fill={`url(#s${id})`} pointerEvents="none" />
        <g fill="var(--paper)" opacity="0.5" pointerEvents="none">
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
  );
}

// A thin ring split by weight, with a figure in the middle.
export function Ring({ legs, value, caption, size = 120, label }) {
  const list = colored(legs).filter((l) => (Number(l.weight) || 0) > 0);
  const total = list.reduce((s, l) => s + Number(l.weight), 0) || 1;
  const r = 50;
  const C = 2 * Math.PI * r;
  const gap = list.length > 1 ? 3 : 0;
  let at = 0;
  return (
    <svg className="ring" width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={label || 'Basket composition'}>
      <circle cx="60" cy="60" r={r} fill="none" stroke="var(--grout)" strokeWidth="9" />
      <g transform="rotate(-90 60 60)">
        {list.map((l, i) => {
          const len = (Number(l.weight) / total) * C;
          const seg = Math.max(len - gap, 0.5);
          const el = (
            <circle
              key={i}
              className="ring-seg"
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke={l.color}
              strokeWidth="9"
              strokeDasharray={`${seg} ${C - seg}`}
              strokeDashoffset={-at}
              style={{ '--len': seg, '--i': i }}
            />
          );
          at += len;
          return el;
        })}
      </g>
      {value !== undefined && (
        <text x="60" y={caption ? 62 : 68} textAnchor="middle" className="ring-v">{value}</text>
      )}
      {caption && <text x="60" y="80" textAnchor="middle" className="ring-c">{caption}</text>}
    </svg>
  );
}
