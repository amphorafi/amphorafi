import Link from 'next/link';
import SiteHeader from './components/SiteHeader';
import SiteFooter from './components/SiteFooter';
import Mark from './components/Mark';

export const metadata = { title: 'Page not found | Amphora' };

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="nf">
        <div className="hero-bg" aria-hidden="true">
          <span className="glow g1" />
          <span className="dots" />
        </div>
        <div className="wrap nf-in">
          <div className="nf-mark"><Mark size={88} /></div>
          <span className="eyebrow">404</span>
          <h1>This vessel is <em>empty.</em></h1>
          <p>The page you looked for is not here. The baskets are.</p>
          <div className="hero-actions">
            <Link href="/explore" className="btn btn-glaze star magnet"><span>Explore baskets</span> <span className="arr">→</span></Link>
            <Link href="/" className="btn btn-line magnet">Back home</Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
