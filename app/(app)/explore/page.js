import BasketList from '../BasketList';

export default function BasketsPage() {
  return (
    <>
      <div className="ph">
        <div>
          <span className="eyebrow">Explore</span>
          <h1>Pick a <em>basket.</em></h1>
        </div>
        <p>Each basket is one token over a fixed set of positions. Open one to see what it holds and how to take part.</p>
      </div>
      <BasketList />
    </>
  );
}
