import Link from 'next/link';
import Mark from './Mark';
import CaBox from './CaBox';
import { XIcon, X_URL, X_HANDLE, GitHubIcon, GITHUB_URL } from './Social';

export default function SiteFooter() {
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="foot-grid">
          <div>
            <p className="foot-line">Your basket.<br /><em>One vessel.</em></p>
            <Link href="/" className="brand foot-brand" aria-label="Amphora home">
              <Mark size={24} />
              <span className="brand-word" style={{ fontSize: 22 }}>Amphora</span>
            </Link>
            <CaBox className="ca-foot" />
          </div>
          <div className="foot-col">
            <h4 className="eyebrow">Protocol</h4>
            <ul>
              <li><Link href="/basket/amphora">Open $AMP</Link></li>
              <li><Link href="/explore">Explore baskets</Link></li>
              <li><Link href="/create">Create a basket</Link></li>
              <li><Link href="/learn">How baskets work</Link></li>
            </ul>
          </div>
          <div className="foot-col">
            <h4 className="eyebrow">Follow</h4>
            <a href={X_URL} target="_blank" rel="noopener noreferrer" className="xfollow spot">
              <span className="xfollow-ic"><XIcon size={16} /></span>
              <span><b>@{X_HANDLE}</b><small>Updates and new baskets on X</small></span>
            </a>
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="xfollow spot">
              <span className="xfollow-ic"><GitHubIcon size={17} /></span>
              <span><b>amphorafi</b><small>Contracts and app source on GitHub</small></span>
            </a>
          </div>
        </div>
        <p className="foot-word" aria-hidden="true">Amphora</p>
        <div className="foot-base">
          <span>© 2026 Amphora. Onchain, self custody, built for the long run. Not financial advice.</span>
          <span>Built on Robinhood Chain</span>
        </div>
      </div>
    </footer>
  );
}
