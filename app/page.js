import Link from 'next/link';
import Reveal from './components/Reveal';
import SiteHeader from './components/SiteHeader';
import SiteFooter from './components/SiteFooter';
import Vessel from './components/Vessel';
import Kiln from './components/Kiln';
import Dither from './components/Dither';
import CaBox from './components/CaBox';
import Walkthrough from './components/Walkthrough';
import { Motion, CountUp, ScrollWords } from './components/Motion';
import { BlurText, Marquee } from './components/Text';
import { BASKETS, ASSETS, legColor } from './baskets';

const KIND_COLOR = { Token: 'var(--terracotta)', Pool: 'var(--slate)', Vault: 'var(--ochre)', Cash: 'var(--olive)' };

const ICONS = {
  mint: <path d="M14 4C14 4 7 12 7 17a7 7 0 0 0 14 0C21 12 14 4 14 4Z" />,
  hold: (
    <>
      <circle cx="14" cy="14" r="9" />
      <path d="M5.5 16.5h17" />
    </>
  ),
  bond: (
    <>
      <rect x="7" y="12" width="14" height="11" rx="2.5" />
      <path d="M10 12V9.5a4 4 0 0 1 8 0V12" />
    </>
  ),
};

const STEPS = [
  { no: '01', tag: 'Mint', icon: 'mint', title: 'Pour in with one token', text: 'Pick a basket. One transaction gets you every position inside it.' },
  { no: '02', tag: 'Hold', icon: 'hold', title: 'It holds its shape', text: 'Keep one token. The reserve keeps the basket near its weights.' },
  { no: '03', tag: 'Bond', icon: 'bond', title: 'Or lock in for more', text: 'Bond now for discounted tokens that vest and stay staked.' },
];

function WeightBar({ legs }) {
  const total = legs.reduce((s, l) => s + l.weight, 0) || 1;
  return (
    <div className="wbar grow" aria-hidden="true">
      {legs.map((l, i) => (
        <span key={i} style={{ width: `${(l.weight / total) * 100}%`, background: legColor(l, i), '--i': i }} />
      ))}
    </div>
  );
}

export default function Home() {
  const own = BASKETS[0];
  const example = BASKETS[1];
  const tokens = example.legs.filter((l) => l.kind === 'Token');
  const others = example.legs.filter((l) => l.kind !== 'Token' && l.kind !== 'Reserve');
  const reserve = example.legs.find((l) => l.kind === 'Reserve');
  const orbit = ['WHYPE', 'KNTQ', 'HYPE/USDC', 'MONTRA', 'vUSDC', 'KNTQ/HYPE', 'USDC', 'MONTRA/HYPE', 'vHYPE'].map((sym) => ASSETS.find((a) => a.sym === sym)).filter(Boolean);
  const strip = ASSETS.map((a) => ({ sym: a.sym, name: a.name, color: KIND_COLOR[a.kind] }));

  return (
    <>
      <Motion />
      <Reveal />
      <SiteHeader />

      <main>
        <section className="hero">
          <div className="hero-bg" aria-hidden="true">
            <Dither
              waveColor="#efae44"
              backgroundColor="#0d0a08"
              ditherMode="bayer"
              colorNum={4}
              pixelSize={2}
              waveSpeed={0.05}
              waveFrequency={3}
              waveAmplitude={0.3}
              mouseEffect="erase"
              mouseRadius={0.3}
              scale={1}
              contrast={1}
              brightness={-0.06}
              mouseStrength={1}
              trail={0.5}
              enableMouseInteraction
              clickRipple
              intro
            />
          </div>
          <div className="wrap">
            <div className="hero-grid">
              <div className="hero-copy">
                <BlurText as="h1" delay={150} lines={[{ text: 'Your whole basket,' }, { text: 'in one vessel.', em: true }]} />
                <BlurText
                  as="p"
                  className="hero-sub"
                  delay={700}
                  lines={[{ text: 'One token for any basket of assets you pick. Elysium tokens, pool liquidity and vaults, carried together. Anyone can create one, anyone can hold one.' }]}
                />
                <div className="hero-actions fade-in">
                  <Link href="/explore" className="btn btn-glaze star magnet">
                    <span>Explore baskets</span> <span className="arr">→</span>
                  </Link>
                  <Link href="/create" className="btn btn-line magnet">Create a basket</Link>
                </div>
                <ul className="hero-proof fade-in">
                  <li><b>Mint</b> in one transaction</li>
                  <li><b>Hold</b> one token, self custody</li>
                  <li><b>Bond</b> for discounted $AMP</li>
                </ul>
                <CaBox className="fade-in" />
              </div>
              <Kiln assets={orbit} />
            </div>

            <div className="vessel-panel tilt spot">
              <Vessel basket={own} />
            </div>
          </div>
        </section>

        <section className="strip">
          <p className="mono strip-label">Assets a basket can carry</p>
          <Marquee items={strip} />
        </section>

        <section className="block block-tight">
          <div className="wrap">
            <div className="steps">
              {STEPS.map((s, i) => (
                <article className="step spot reveal" key={s.no} style={{ '--delay': `${i * 90}ms` }}>
                  <span className="step-no" aria-hidden="true">{s.no}</span>
                  <svg className="step-ic" viewBox="0 0 28 28" aria-hidden="true">{ICONS[s.icon]}</svg>
                  <span className="eyebrow">{s.no} · {s.tag}</span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="block">
          <div className="wrap">
            <ScrollWords
              accent={[26, 27, 28]}
              text="Holding HYPE, KNTQ, pool liquidity and a lending vault by hand means many trades, many approvals and many screens to watch. Amphora carries all of it in one token, with rules written once and kept."
            />
          </div>
        </section>

        <section className="block">
          <div className="wrap">
            <div className="block-head">
              <div>
                <span className="eyebrow">Try it</span>
                <BlurText view lines={[{ text: 'Walk through' }, { text: 'a basket', em: true }]} />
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
                <BlurText view lines={[{ text: 'Join a' }, { text: 'basket', em: true }]} />
              </div>
              <Link href="/explore" className="link-mono">Browse all baskets <span className="arr">→</span></Link>
            </div>

            <div className="cards">
              <article className="bcard spot reveal">
                <WeightBar legs={own.legs} />
                <div className="bcard-head">
                  <div>
                    <h3>{own.ticker}</h3>
                    <p className="sub mono">Run by Amphora itself</p>
                  </div>
                  <span className="badge mono">Fee share</span>
                </div>
                <ul>
                  <li><span><i style={{ background: 'var(--terracotta)' }} />A share of app fees for stakers</span></li>
                  <li><span><i style={{ background: 'var(--slate)' }} />Same rules as any other basket</span></li>
                  <li><span><i style={{ background: 'var(--ochre)' }} />Amounts are never promised</span></li>
                </ul>
                <Link href={`/basket/${own.slug}`} className="btn btn-line">Open {own.ticker} <span className="arr">→</span></Link>
              </article>

              <article className="bcard spot reveal" style={{ '--delay': '90ms' }}>
                <WeightBar legs={example.legs} />
                <div className="bcard-head">
                  <div>
                    <h3>{example.name}</h3>
                    <p className="sub mono">How a reserve is put together</p>
                  </div>
                  <div className="count">
                    <b><CountUp value={example.legs.length} duration={900} /></b>
                    <span className="mono">Positions</span>
                  </div>
                </div>
                <ul>
                  {tokens.slice(0, 3).map((l, i) => (
                    <li key={l.name}><span><i style={{ background: legColor(l, i) }} />{l.name}</span><em>{l.weight}%</em></li>
                  ))}
                  <li><span><i style={{ background: 'var(--olive)' }} />{others.length} pool positions</span><em>{others.reduce((s, l) => s + l.weight, 0)}%</em></li>
                  {reserve && <li><span><i style={{ background: legColor(reserve, 0) }} />{reserve.name}</span><em>{reserve.weight}%</em></li>}
                </ul>
                <Link href={`/basket/${example.slug}`} className="btn btn-line">See this basket <span className="arr">→</span></Link>
              </article>
            </div>

            <div className="feeline reveal">
              <span className="eyebrow">App fees</span>
              <p><b>$AMP</b> is the fee sharing basket of Amphora. Its contract address is only ever published on this site.</p>
            </div>
          </div>
        </section>

        <section className="block">
          <div className="wrap">
            <div className="cta spot reveal">
              <span className="cta-glow" aria-hidden="true" />
              <span className="eyebrow">Start here</span>
              <BlurText view lines={[{ text: 'Carry a whole basket' }, { text: 'in one token.', em: true }]} />
              <p>Open a basket someone already set, or lay out your own in a few steps.</p>
              <div className="hero-actions">
                <Link href="/explore" className="btn btn-glaze star magnet"><span>Launch app</span> <span className="arr">→</span></Link>
                <Link href="/learn" className="btn btn-line magnet">How baskets work</Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
