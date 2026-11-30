// Draft baskets shown in the app before contracts are deployed.
// Nothing here is live: there are no prices, balances or yields to show yet.

export const COLORS = ['var(--terracotta)', 'var(--slate)', 'var(--ochre)', 'var(--olive)', 'var(--umber)', 'var(--bone)'];

export const SHAPE_NAMES = {
  single: 'Single',
  weighted: 'Weighted',
  grouped: 'Grouped',
  cash: 'Cash family',
};

export const BASKETS = [
  {
    slug: 'amphora',
    ticker: '$AMP',
    name: 'Protocol basket',
    shape: 'weighted',
    blurb: 'The basket Amphora runs for itself. Holders share in app fees under the same rules as any other basket.',
    legs: [
      { name: 'Basket token in reserve', kind: 'Reserve', weight: 40 },
      { name: 'ETH / USDC pool liquidity', kind: 'Pool', weight: 25 },
      { name: 'USDC lending vault', kind: 'Vault', weight: 20 },
      { name: 'Fee reserve', kind: 'Cash', weight: 15 },
    ],
  },
  {
    slug: 'seven',
    ticker: '$SEVN',
    name: 'Seven large caps',
    shape: 'weighted',
    blurb: 'Seven of the largest US companies as stock tokens, equal weight, in one piece.',
    legs: [
      { name: 'AAPL stock token', kind: 'Stock', weight: 10 },
      { name: 'MSFT stock token', kind: 'Stock', weight: 10 },
      { name: 'NVDA stock token', kind: 'Stock', weight: 10 },
      { name: 'AMZN stock token', kind: 'Stock', weight: 10 },
      { name: 'GOOGL stock token', kind: 'Stock', weight: 10 },
      { name: 'META stock token', kind: 'Stock', weight: 10 },
      { name: 'TSLA stock token', kind: 'Stock', weight: 10 },
      { name: 'Basket token in reserve', kind: 'Reserve', weight: 30 },
    ],
  },
  {
    slug: 'compute',
    ticker: '$CMPT',
    name: 'Compute',
    shape: 'grouped',
    blurb: 'Chip makers and cloud names held as two groups: one marked on its own, one against a shared target.',
    legs: [
      { name: 'Chip makers group', kind: 'Group', weight: 35 },
      { name: 'Cloud group', kind: 'Group', weight: 25 },
      { name: 'Basket token in reserve', kind: 'Reserve', weight: 40 },
    ],
  },
  {
    slug: 'stable',
    ticker: '$STBL',
    name: 'Stable family',
    shape: 'cash',
    blurb: 'One cash asset spread across three lending vaults. Exit returns the cash asset.',
    legs: [
      { name: 'USDC cash', kind: 'Cash', weight: 30 },
      { name: 'Lending vault A', kind: 'Vault', weight: 15 },
      { name: 'Lending vault B', kind: 'Vault', weight: 15 },
      { name: 'Lending vault C', kind: 'Vault', weight: 10 },
      { name: 'Basket token in reserve', kind: 'Reserve', weight: 30 },
    ],
  },
];

// Assets a creator can place in a basket, grouped for the picker.
export const ASSETS = [
  { sym: 'AAPL', name: 'Apple', kind: 'Stock' },
  { sym: 'MSFT', name: 'Microsoft', kind: 'Stock' },
  { sym: 'NVDA', name: 'NVIDIA', kind: 'Stock' },
  { sym: 'AMZN', name: 'Amazon', kind: 'Stock' },
  { sym: 'GOOGL', name: 'Alphabet', kind: 'Stock' },
  { sym: 'META', name: 'Meta', kind: 'Stock' },
  { sym: 'TSLA', name: 'Tesla', kind: 'Stock' },
  { sym: 'AMD', name: 'AMD', kind: 'Stock' },
  { sym: 'AVGO', name: 'Broadcom', kind: 'Stock' },
  { sym: 'NFLX', name: 'Netflix', kind: 'Stock' },
  { sym: 'PLTR', name: 'Palantir', kind: 'Stock' },
  { sym: 'COIN', name: 'Coinbase', kind: 'Stock' },
  { sym: 'HOOD', name: 'Robinhood', kind: 'Stock' },
  { sym: 'SPY', name: 'S&P 500 ETF', kind: 'Stock' },
  { sym: 'QQQ', name: 'Nasdaq 100 ETF', kind: 'Stock' },
  { sym: 'ETH/USDC', name: 'ETH / USDC pool', kind: 'Pool' },
  { sym: 'WETH/USDC', name: 'WETH / USDC pool', kind: 'Pool' },
  { sym: 'vUSDC', name: 'USDC lending vault', kind: 'Vault' },
  { sym: 'vETH', name: 'ETH lending vault', kind: 'Vault' },
  { sym: 'USDC', name: 'USDC', kind: 'Cash' },
  { sym: 'ETH', name: 'ETH', kind: 'Cash' },
];

export const ASSET_GROUPS = [
  { kind: 'Stock', label: 'Stock tokens' },
  { kind: 'Pool', label: 'Pool liquidity' },
  { kind: 'Vault', label: 'Vaults' },
  { kind: 'Cash', label: 'Cash' },
];

export function getAsset(sym) {
  return ASSETS.find((a) => a.sym === sym);
}

export function getBasket(slug) {
  return BASKETS.find((b) => b.slug === slug);
}

// Reserve rows always render in umber so the basket's own token is easy to spot.
export function legColor(leg, i) {
  if (leg.kind === 'Reserve') return 'var(--umber)';
  return COLORS[i % 4];
}
