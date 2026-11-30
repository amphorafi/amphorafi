'use client';

import Link from 'next/link';
import { SHAPE_NAMES } from '../baskets';
import WeightMosaic from '../components/WeightMosaic';
import { useBaskets, fmt } from '../../lib/amphora';

export default function BasketList() {
  const { baskets, loading, error, onchain } = useBaskets();

  if (loading) return <p className="note">Reading baskets from Robinhood Chain…</p>;
  if (error) return <p className="err">{error}</p>;
  if (baskets.length === 0) {
    return (
      <div className="empty">
        <WeightMosaic legs={[{ name: 'Empty', kind: 'Cash', weight: 100 }]} size="md" label="No baskets" />
        <div>
          <h2>No baskets yet.</h2>
          <p>Be the first to lay one out. Its first bond opens the market.</p>
          <Link href="/create" className="ab-btn">Create a basket</Link>
        </div>
      </div>
    );
  }

  return (
    <ul className="bl">
      {baskets.map((b) => {
        const reserve = b.legs.filter((l) => l.kind === 'Reserve').reduce((s, l) => s + l.weight, 0);
        return (
          <li key={b.slug}>
            <Link href={`/basket/${b.slug}`}>
              <WeightMosaic legs={b.legs} size="sm" label={`${b.name} composition`} />
              <div>
                <h2>{b.name}<span className="tk">{b.ticker}</span></h2>
                <p>{b.blurb}</p>
              </div>
              <div className="col">
                <span className="mono">{onchain ? 'Price' : 'Shape'}</span>
                <span>{onchain ? (b.live.active ? `${fmt(b.live.price, 6)} ETH` : 'Awaiting first bond') : SHAPE_NAMES[b.shape]}</span>
              </div>
              <div className="col">
                <span className="mono">{onchain ? 'Backing' : 'Own token'}</span>
                <span>{onchain ? `${fmt(b.live.backing, 6)} ETH` : `${reserve}% of reserve`}</span>
              </div>
              <span className="go" aria-hidden="true">→</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
