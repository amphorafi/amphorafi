import { Ring } from './Composition';

// A basket shape drawn as a ring. Each letter in `pattern` is one share of the reserve.
const FILL = {
  u: 'var(--umber)',
  t: 'var(--terracotta)',
  o: 'var(--ochre)',
  s: 'var(--slate)',
  v: 'var(--olive)',
  b: 'var(--bone)',
};

export default function Shape({ pattern, label }) {
  const counts = {};
  for (const k of pattern.replace(/\s+/g, '')) counts[k] = (counts[k] || 0) + 1;
  const legs = Object.entries(counts).map(([k, n]) => ({ name: k, weight: n, color: FILL[k] || 'var(--rule)' }));
  const positions = legs.filter((l) => l.name !== 'u').length;
  return (
    <div className="shape-fig">
      <Ring legs={legs} value={positions} caption="POSITIONS" size={180} label={label} />
    </div>
  );
}
