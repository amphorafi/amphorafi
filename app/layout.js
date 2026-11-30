import './globals.css';
import { Fraunces, Hanken_Grotesk, JetBrains_Mono } from 'next/font/google';

const serif = Fraunces({ subsets: ['latin'], weight: ['400', '500', '600'], style: ['normal', 'italic'], variable: '--font-serif', display: 'swap' });
const sans = Hanken_Grotesk({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-sans', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-mono', display: 'swap' });

export const metadata = {
  title: 'Amphora | One token for a whole basket',
  description: 'Amphora carries a basket of stock tokens, pool liquidity and vaults as one token on Robinhood Chain. Anyone can create one. Token: $AMP.',
};

export const viewport = { themeColor: '#13100d' };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
