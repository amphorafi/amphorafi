import Link from 'next/link';
import './app.css';
import Mark from '../components/Mark';
import AppNav from './AppNav';
import { XButton, GitHubButton } from '../components/Social';
import { Motion } from '../components/Motion';
import { WalletProvider, WalletButton } from '../components/Wallet';

export const metadata = {
  title: 'Amphora App | Baskets on Robinhood Chain',
};

export default function AppLayout({ children }) {
  return (
    <WalletProvider>
      <Motion />
      <div className="as">
        <aside className="rail">
          <Link href="/" className="brand" aria-label="Amphora home">
            <Mark size={26} />
            <span className="brand-word">Amphora</span>
          </Link>
          <AppNav />
          <Link href="/basket/amphora" className="rail-card spot">
            <span className="eyebrow">Protocol basket</span>
            <b>$AMP</b>
            <span>A share of app fees for stakers.</span>
            <span className="rail-go">Open $AMP <span className="arr">→</span></span>
          </Link>
          <div className="rail-foot">
            <Link href="/" className="rail-back">← Back to site</Link>
            <span className="socials"><XButton className="xbtn-sm" /><GitHubButton className="xbtn-sm" /></span>
          </div>
        </aside>
        <div className="as-main">
          <header className="ab">
            <Link href="/" className="brand ab-brand" aria-label="Amphora home">
              <Mark size={24} />
              <span className="brand-word">Amphora</span>
            </Link>
            <span className="chain mono">
              <img src="/robinhood-mark.png" alt="" width="22" height="22" />
              Robinhood Chain
              <i className="live-dot" />
            </span>
            <span className="socials"><XButton /><GitHubButton /></span>
            <WalletButton />
          </header>
          <main className="as-body">{children}</main>
        </div>
        <AppNav dock />
      </div>
    </WalletProvider>
  );
}
