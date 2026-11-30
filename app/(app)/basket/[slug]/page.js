import { BASKETS, getBasket } from '../../../baskets';
import { ONCHAIN } from '../../../../lib/contracts';
import BasketView from './BasketView';

export function generateStaticParams() {
  return BASKETS.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const b = ONCHAIN ? null : getBasket(slug);
  return { title: b ? `${b.ticker} ${b.name} | Amphora` : `$${slug.toUpperCase()} | Amphora` };
}

export default async function BasketPage({ params }) {
  const { slug } = await params;
  return <BasketView slug={slug} />;
}
