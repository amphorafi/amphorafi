'use client';

import Link from 'next/link';
import { SHAPE_NAMES, legColor } from '../../../baskets';
import { VesselSvg } from '../../../components/Composition';
import { useBasket, fmt } from '../../../../lib/amphora';
import { EXPLORER } from '../../../../lib/chain';
import ActionPanel from './ActionPanel';
import CaBox from '../../../components/CaBox';

const days = (s) => Math.round(Number(s) / 86400);
const pct = (bps) => `${(Number(bps) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}%`;

export default function BasketView({ slug }) {
  const { basket: b, loading, error, reload, onchain } = useBasket(slug);

  if (loading) return <p className="note">Reading the basket from Elysium…</p>;
  if (error) return <p className="err">{error}</p>;
  if (!b) {
    return (
      <div className="ph">
        <div>
          <Link href="/explore" className="back mono">← All baskets</Link>
          <h1>Basket not found.</h1>
        </div>
      </div>
    );
  }

  const live = b.live;
  const reserve = b.legs.filter((l) => l.kind === 'Reserve').reduce((s, l) => s + l.weight, 0);

  return (
    <>
      <div className="ph">
        <div>
          <Link href="/explore" className="back mono">← All baskets</Link>
          <h1>{b.name} <span className="chip mono">{b.ticker}</span></h1>
        </div>
        <p>{b.blurb}</p>
      </div>
      {slug === 'amphora' && <CaBox className="ca-page" />}

      <div className="bd">
        <div>
          {live && (
            <>
              <h2 className="sub-h">Market</h2>
              <dl className="facts" style={{ marginBottom: 32 }}>
                <div><dt>Status</dt><dd>{live.active ? 'Open' : 'Awaiting first bond'}</dd></div>
                {live.hasStocks && <div><dt>Token prices</dt><dd>{live.pricesLive ? 'Fresh' : 'Refreshing, orders use the pool'}</dd></div>}
                <div><dt>Price, 30 min average</dt><dd>{live.active ? `${fmt(live.price, 6)} HYPE` : `${fmt(live.config.initialPrice, 6)} HYPE`}</dd></div>
                <div><dt>Backing per token</dt><dd>{fmt(live.backing, 6)} HYPE</dd></div>
                <div><dt>Treasury</dt><dd>{fmt(live.treasury, 4)} HYPE</dd></div>
                <div><dt>Circulating</dt><dd>{fmt(live.circulating, 2)}</dd></div>
                <div><dt>Total supply</dt><dd>{fmt(live.supply, 2)}</dd></div>
              </dl>
            </>
          )}

          <section className="panel spot">
          <h2 className="sub-h">What it holds</h2>
          <div className="bd-comp">
            <div className="comp-fig"><VesselSvg legs={b.legs} label={`${b.name} drawn as a vessel, filled by weight`} /></div>
            <table className="ltable">
              <thead>
                <tr><th>Position</th><th>Type</th><th>Weight</th></tr>
              </thead>
              <tbody>
                {b.legs.map((l, i) => (
                  <tr key={`${l.name}-${i}`}>
                    <td><span className="sw" style={{ background: legColor(l, i) }} />{l.name}</td>
                    <td>{l.kind}</td>
                    <td>{l.weight}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </section>

          <h2 className="sub-h">Rules</h2>
          {live ? (
            <dl className="facts">
              <div><dt>Shape</dt><dd>{SHAPE_NAMES[b.shape]}</dd></div>
              <div><dt>Rewards every 8 hours</dt><dd>{pct(live.config.expansionBps)} of supply</dd></div>
              <div><dt>Bond terms</dt><dd>{days(live.config.minBondTerm)} to {days(live.config.maxBondTerm)} days</dd></div>
              <div><dt>Mint opens above backing</dt><dd>{pct(live.config.mintPremiumBps)} over</dd></div>
              <div><dt>Burn opens below backing</dt><dd>{pct(live.config.burnDiscountBps)} under</dd></div>
              <div><dt>Longest bond discount</dt><dd>{pct(live.config.maxBondDiscountBps)}</dd></div>
              {live.hasStocks && <div><dt>Rebalancing reward</dt><dd>{pct(live.config.fillBonusBps)}</dd></div>}
            </dl>
          ) : (
            <dl className="facts">
              <div><dt>Shape</dt><dd>{SHAPE_NAMES[b.shape]}</dd></div>
              <div><dt>Positions</dt><dd>{b.legs.length}</dd></div>
              <div><dt>Own token in reserve</dt><dd>{reserve}%</dd></div>
              <div><dt>Rewards</dt><dd>Every 8 hours</dd></div>
              <div><dt>Bond terms</dt><dd>7 to 90 days</dd></div>
              <div><dt>Rules after launch</dt><dd>Fixed</dd></div>
            </dl>
          )}

          {live && (
            <p className="note mono" style={{ marginTop: 20 }}>
              <a href={`${EXPLORER}/address/${live.token}`} target="_blank" rel="noreferrer">Token contract ↗</a>
              {'   '}
              <a href={`${EXPLORER}/address/${live.core}`} target="_blank" rel="noreferrer">Basket contract ↗</a>
            </p>
          )}
        </div>

        <ActionPanel basket={b} onDone={reload} onchain={onchain} />
      </div>
    </>
  );
}
