import Link from 'next/link';
import Reveal from './components/Reveal';
import SiteHeader from './components/SiteHeader';
import SiteFooter from './components/SiteFooter';
import Vessel from './components/Vessel';
import Walkthrough from './components/Walkthrough';
import { BASKETS, legColor } from './baskets';

const STEPS = [
  { no: '01 / Mint', title: 'Pour in with one token', text: 'Pick a basket. One transaction gets you every position inside it.' },
  { no: '02 / Hold', title: 'It holds its shape', text: 'Keep one token. The reserve keeps the basket near its weights.' },
  { no: '03 / Bond', title: 'Or lock in for more', text: 'Bond now for discounted tokens that vest and stay staked.' },
];

export default function Home() {
  const own = BASKETS[0];
  const example = BASKETS[1];
  const stocks = example.legs.filter((l) => l.kind === 'Stock');
  const reserve = example.legs.find((l) => l.kind === 'Reserve');

  return (
    <>
      <Reveal />
      <SiteHeader />

      <main>
        <section className="hero">
          <div className="wrap">
            <span className="pill mono"><i />A basket token on Robinhood Chain</span>
            <h1 className="line-in">
              <span><span>Your whole basket,</span></span>
              <span><span><em>in one vessel.</em></span></span>
            </h1>
            <p className="hero-sub fade-in">
              One token for any basket of assets you pick. Stock tokens, pool liquidity and vaults, carried together.
              Anyone can create one, anyone can hold one.
            </p>
            <div className="hero-actions fade-in">
              <Link href="/explore" className="btn btn-glaze">Explore baskets <span className="arr">→</span></Link>
              <Link href="/create" className="btn btn-line">Create a basket</Link>
            </div>

            <div className="vessel-panel">
              <Vessel basket={own} />
            </div>

            <div className="steps">
              {STEPS.map((s) => (
                <div className="step reveal" key={s.no}>
                  <span className="eyebrow">{s.no}</span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="block">
          <div className="wrap">
            <div className="block-head">
              <div>
                <span className="eyebrow">Try it</span>
                <h2>Walk through a basket</h2>
                <p>Pick a step. See what you do and what the basket does.</p>
              </div>
            </div>
            <Walkthrough />
          </div>
        </section>

        <section className="block">
          <div className="wrap">
            <div className="block-head">
              <div>
                <span className="eyebrow">Ready to open</span>
                <h2>Join a basket</h2>
              </div>
              <Link href="/explore" className="link-mono">Browse all baskets →</Link>
            </div>

            <div className="cards">
              <article className="bcard reveal">
                <div className="bcard-head">
                  <div>
                    <h3>{own.ticker}</h3>
                    <p className="sub mono">The protocol’s own basket</p>
                  </div>
                  <span className="badge mono">Fee share</span>
                </div>
                <ul>
                  <li><span><i style={{ background: 'var(--terracotta)' }} />A share of app fees for stakers</span></li>
                  <li><span><i style={{ background: 'var(--slate)' }} />Same rules as any other basket</span></li>
                  <li><span><i style={{ background: 'var(--ochre)' }} />Amounts are never promised</span></li>
                </ul>
                <Link href={`/basket/${own.slug}`} className="btn btn-line">Open {own.ticker}</Link>
              </article>

              <article className="bcard reveal">
                <div className="bcard-head">
                  <div>
                    <h3>{example.name}</h3>
                    <p className="sub mono">How a reserve is put together</p>
                  </div>
                  <div className="count">
                    <b>{example.legs.length}</b>
                    <span className="mono" style={{ color: 'var(--ink-3)' }}>Positions</span>
                  </div>
                </div>
                <ul>
                  {stocks.slice(0, 3).map((l, i) => (
                    <li key={l.name}><span><i style={{ background: legColor(l, i) }} />{l.name}</span><em>{l.weight}%</em></li>
                  ))}
                  <li><span><i style={{ background: 'var(--olive)' }} />{stocks.length - 3} more stock tokens</span><em>{(stocks.length - 3) * stocks[0].weight}%</em></li>
                  {reserve && <li><span><i style={{ background: legColor(reserve, 0) }} />{reserve.name}</span><em>{reserve.weight}%</em></li>}
                </ul>
                <Link href={`/basket/${example.slug}`} className="btn btn-line">See this basket</Link>
              </article>
            </div>

            <div className="feeline reveal">
              <span className="eyebrow">App fees</span>
              <p><b>$AMP</b> is the fee sharing basket of Amphora. Its contract address is only ever published on this site.</p>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
