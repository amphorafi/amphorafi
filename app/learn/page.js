import Reveal from '../components/Reveal';
import Shape from '../components/Shape';
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
import { LEDGER, SHAPES, POINTS, NOTES } from '../content';

export const metadata = { title: 'How baskets work | Amphora' };

function Label({ num, children }) {
  return (
    <div className="sec-label">
      <span className="num">{num}</span>
      <span className="mono">{children}</span>
    </div>
  );
}

export default function Learn() {
  return (
    <>
      <Reveal />
      <SiteHeader />
      <main>
        <section className="learn-head">
          <div className="wrap">
            <span className="eyebrow">Learn</span>
            <h1>How a basket <em>carries</em> many things as one.</h1>
            <p>Everything an Amphora basket does, in plain terms. Read this before you put anything in.</p>
          </div>
        </section>

        <section className="sec">
          <div className="wrap grid">
            <Label num="01">The idea</Label>
            <div className="sec-body">
              <div className="rule" />
              <p className="lead reveal">A basket you would otherwise build by hand, <em>held as one piece.</em></p>
              <div className="cols-2 reveal">
                <p>
                  Holding a spread of stock tokens, a stable lending position and some pool liquidity means many
                  transactions, many approvals and many things to watch. Amphora carries them in one token with fixed rules.
                </p>
                <p>
                  Anyone can lay out a basket. Its rules are written once and cannot be rewritten after it opens. A bad
                  setup means a new basket, not a quiet change to an old one.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="sec">
          <div className="wrap grid">
            <Label num="02">How it works</Label>
            <div className="sec-body">
              <div className="rule" />
              <table className="ledger reveal">
                <thead>
                  <tr><th>Action</th><th>You do</th><th>The contract does</th><th>You hold</th></tr>
                </thead>
                <tbody>
                  {LEDGER.map((r) => (
                    <tr key={r.act}>
                      <td className="act">{r.act}</td>
                      <td data-k="You do">{r.you}</td>
                      <td data-k="The contract does">{r.contract}</td>
                      <td data-k="You hold" className="hold">{r.hold}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="sec">
          <div className="wrap grid">
            <Label num="03">Basket shapes</Label>
            <div className="sec-body">
              <div className="rule" />
              <div className="figs">
                {SHAPES.map((s) => (
                  <figure className="fig reveal" key={s.title}>
                    <Shape pattern={s.pattern} label={`${s.title} basket reserve`} />
                    <figcaption>
                      <span className="fig-no mono">{s.no}</span>
                      <h3>{s.title}</h3>
                      <p>{s.text}</p>
                    </figcaption>
                  </figure>
                ))}
              </div>
              <p className="fig-cap mono" style={{ paddingTop: 24 }}>
                <span>Umber tiles are the basket token itself, sitting in its own reserve.</span>
              </p>
            </div>
          </div>
        </section>

        <section className="sec">
          <div className="wrap grid">
            <Label num="04">Why this chain</Label>
            <div className="sec-body">
              <div className="rule" />
              <div className="spread">
                <div className="reveal">
                  <p className="pull">Stocks that trade at 3&nbsp;a.m. need baskets that <em>price</em> at 3&nbsp;a.m.</p>
                  <div className="dial">
                    <svg viewBox="0 0 150 150" aria-hidden="true">
                      <circle cx="75" cy="75" r="72" fill="none" stroke="var(--line-2)" strokeWidth="1" />
                      <path d="M75 3 A72 72 0 0 1 147 75 L75 75 Z" fill="var(--slate)" opacity="0.22" />
                      {Array.from({ length: 24 }).map((_, i) => (
                        <line key={i} x1="75" y1="7" x2="75" y2={i % 6 === 0 ? 18 : 12} stroke="var(--ink-3)" strokeWidth="1" transform={`rotate(${i * 15} 75 75)`} />
                      ))}
                      <line className="hand" x1="75" y1="75" x2="75" y2="16" stroke="var(--terracotta)" strokeWidth="2" />
                      <circle cx="75" cy="75" r="3" fill="var(--ink)" />
                    </svg>
                    <p>The shaded quarter is when US exchanges are open. The rest of the day, a basket still has to answer what it is worth.</p>
                  </div>
                </div>
                <ul className="points reveal">
                  {POINTS.map((p) => (
                    <li key={p.k}><span className="k">{p.k}</span><span><b>{p.title}</b>{p.text}</span></li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section id="terms" className="sec">
          <div className="wrap grid">
            <Label num="05">Plain terms</Label>
            <div className="sec-body">
              <div className="rule" />
              <p className="lead reveal" style={{ marginBottom: 48 }}>What we will say <em>before</em> you put anything in.</p>
              <ol className="notes reveal">
                {NOTES.map(([b, t]) => (
                  <li key={b}><b>{b}</b> {t}</li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
