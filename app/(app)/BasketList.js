'use client';

import Link from 'next/link';
import { SHAPE_NAMES } from '../baskets';
import WeightMosaic from '../components/WeightMosaic';
import { useBaskets, fmt } from '../../lib/amphora';

function Skeleton() {
  return (
    <div className="bgrid" aria-busy="true" aria-label="Reading baskets">
      {[0, 1, 2, 3].map((i) => <div key={i} className="bcell sk" />)}
    </div>
  );
}

export default function BasketList() {
  const { baskets, loading, error, onchain } = useBaskets();

  if (loading) return <Skeleton />;
  if (error) return <p className="err">{error}</p>;
  if (baskets.length === 0) {
    return (
      <div className="empty spot">
        <WeightMosaic legs={[{ name: 'Empty', kind: 'Cash', weight: 100 }]} size="md" label="No baskets" />
        <div>
          <h2>No baskets yet.</h2>
          <p>Be the first to lay one out. Its first bond opens the market.</p>
          <Link href="/create" className="ab-btn magnet">Create a basket</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bgrid">
      {baskets.map((b, i) => {
        const reserve = b.legs.filter((l) => l.kind === 'Reserve').reduce((s, l) => s + l.weight, 0);
        const feat = b.ticker === '$AMP';
        return (
          <Link key={b.slug} href={`/basket/${b.slug}`} className={`bcell spot${feat ? ' feat' : ''}`} style={{ '--i': i }}>
            <WeightMosaic legs={b.legs} size={feat ? 'md' : 'sm'} label={`${b.name} composition`} />
            <div className="bcell-body">
              <div className="bcell-top">
                <span className="chip mono">{b.ticker}</span>
                {feat && <span className="chip chip-glaze mono">Fee share</span>}
              </div>
              <h2>{b.name}</h2>
              <p>{b.blurb}</p>
              <dl className="bcell-stats">
                <div>
                  <dt className="mono">{onchain ? 'Price' : 'Shape'}</dt>
                  <dd>{onchain ? (b.live.active ? `${fmt(b.live.price, 6)} ETH` : 'Awaiting first bond') : SHAPE_NAMES[b.shape]}</dd>
                </div>
                <div>
                  <dt className="mono">{onchain ? 'Backing' : 'Own token'}</dt>
                  <dd>{onchain ? `${fmt(b.live.backing, 6)} ETH` : `${reserve}% of reserve`}</dd>
                </div>
                <div>
                  <dt className="mono">Positions</dt>
                  <dd>{b.legs.length}</dd>
                </div>
              </dl>
              <span className="bcell-go">Open basket <span className="arr">→</span></span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
