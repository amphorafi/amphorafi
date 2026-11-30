import './globals.css';
import { Instrument_Serif, Geist, Geist_Mono } from 'next/font/google';

const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-serif', display: 'swap' });
const sans = Geist({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const mono = Geist_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

export const metadata = {
  title: 'Amphora | One token for a whole basket',
  description: 'Amphora carries a basket of stock tokens, pool liquidity and vaults as one token on Robinhood Chain. Anyone can create one. Token: $AMP.',
};

export const viewport = { themeColor: '#0d0a08' };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
