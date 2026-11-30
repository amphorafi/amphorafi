import { legColor } from '../baskets';

// Draws a basket as a 10 x 10 mosaic: each tile is one percent of the reserve.
// Uses largest remainder rounding so the tiles always add up to 100.
export function tilesFor(legs) {
  const total = legs.reduce((s, l) => s + (Number(l.weight) || 0), 0);
  if (total <= 0) return Array(100).fill(null);
  const raw = legs.map((l) => ((Number(l.weight) || 0) / total) * 100);
  const counts = raw.map(Math.floor);
  let left = 100 - counts.reduce((s, n) => s + n, 0);
  raw
    .map((r, i) => [r - Math.floor(r), i])
    .sort((a, b) => b[0] - a[0])
    .forEach(([, i]) => {
      if (left > 0) {
        counts[i] += 1;
        left -= 1;
      }
    });
  const out = [];
  counts.forEach((n, i) => {
    for (let k = 0; k < n; k++) out.push(i);
  });
  return out;
}

export default function WeightMosaic({ legs, size = 'md', label }) {
  const tiles = tilesFor(legs);
  return (
    <div className={`wm wm-${size}`} role="img" aria-label={label || 'Basket composition'}>
      {tiles.map((i, k) => (
        <span key={k} style={{ background: i === null ? 'var(--paper)' : legColor(legs[i], i) }} />
      ))}
    </div>
  );
}
