import Link from 'next/link';
import './app.css';
import Mark from '../components/Mark';
import AppNav from './AppNav';
import { WalletProvider, WalletButton } from '../components/Wallet';

export const metadata = {
  title: 'Amphora App | Baskets on Robinhood Chain',
};

export default function AppLayout({ children }) {
  return (
    <WalletProvider>
      <div className="as">
        <aside className="rail">
          <Link href="/" className="brand" aria-label="Amphora home">
            <Mark size={24} />
            <span className="brand-word" style={{ fontSize: 26 }}>Amphora</span>
          </Link>
          <AppNav />
          <div className="rail-foot">
            <p>One token over a basket of stock tokens, liquidity and vaults.</p>
            <Link href="/" className="mono rail-back">Back to site</Link>
          </div>
        </aside>
        <div className="as-main">
          <header className="ab">
            <span className="chain mono">
              <img src="/robinhood-mark.png" alt="" width="24" height="24" />
              Robinhood Chain
            </span>
            <WalletButton />
          </header>
          <main className="as-body">{children}</main>
        </div>
      </div>
    </WalletProvider>
  );
}
