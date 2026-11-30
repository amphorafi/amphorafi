import Portfolio from './Portfolio';

export const metadata = { title: 'Portfolio | Amphora' };

export default function PortfolioPage() {
  return (
    <>
      <div className="ph">
        <div>
          <span className="eyebrow mono">Portfolio</span>
          <h1>Your positions.</h1>
        </div>
        <p>Basket tokens, staked units and bonds held by the connected wallet.</p>
      </div>
      <Portfolio />
    </>
  );
}
