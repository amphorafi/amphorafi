// A 6 x 6 tile drawing of a basket's reserve. Each letter in `pattern` is one tile.
const FILL = {
  u: 'var(--umber)',
  t: 'var(--terracotta)',
  o: 'var(--ochre)',
  s: 'var(--slate)',
  v: 'var(--olive)',
  b: 'var(--bone)',
  '.': 'var(--paper)',
};

export default function Shape({ pattern, label }) {
  const cells = pattern.replace(/\s+/g, '').split('');
  return (
    <svg viewBox="0 0 61 61" role="img" aria-label={label}>
      {cells.map((k, i) => (
        <rect
          key={i}
          className="t"
          x={1 + (i % 6) * 10}
          y={1 + Math.floor(i / 6) * 10}
          width="9"
          height="9"
          fill={FILL[k] || FILL['.']}
        />
      ))}
    </svg>
  );
}
