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
      { name: 'HYPE / USDC pool liquidity', kind: 'Pool', weight: 25 },
      { name: 'USDC lending vault', kind: 'Vault', weight: 20 },
      { name: 'Fee reserve', kind: 'Cash', weight: 15 },
    ],
  },
  {
    slug: 'elysium',
    ticker: '$ELYS',
    name: 'Elysium core',
    shape: 'weighted',
    blurb: 'The core names on Elysium in one piece: HYPE, KNTQ and MONTRA, with pool liquidity underneath.',
    legs: [
      { name: 'WHYPE', kind: 'Token', weight: 20 },
      { name: 'KNTQ', kind: 'Token', weight: 15 },
      { name: 'MONTRA', kind: 'Token', weight: 10 },
      { name: 'KNTQ / HYPE pool liquidity', kind: 'Pool', weight: 15 },
      { name: 'MONTRA / HYPE pool liquidity', kind: 'Pool', weight: 10 },
      { name: 'Basket token in reserve', kind: 'Reserve', weight: 30 },
    ],
  },
  {
    slug: 'hype',
    ticker: '$HYPX',
    name: 'HYPE family',
    shape: 'grouped',
    blurb: 'HYPE held two ways as two groups: plain WHYPE marked on its own, and HYPE pool liquidity against a shared target.',
    legs: [
      { name: 'WHYPE group', kind: 'Group', weight: 35 },
      { name: 'HYPE pool group', kind: 'Group', weight: 25 },
      { name: 'Basket token in reserve', kind: 'Reserve', weight: 40 },
    ],
  },
  {
    slug: 'stable',
    ticker: '$STBL',
    name: 'Stable family',
    shape: 'cash',
    blurb: 'USDC spread across three lending vaults on Elysium. Exit returns USDC.',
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
  { sym: 'WHYPE', name: 'Wrapped HYPE', kind: 'Token' },
  { sym: 'KNTQ', name: 'Kinetiq', kind: 'Token' },
  { sym: 'MONTRA', name: 'Montra', kind: 'Token' },
  { sym: 'HYPE/USDC', name: 'HYPE / USDC pool', kind: 'Pool' },
  { sym: 'KNTQ/HYPE', name: 'KNTQ / HYPE pool', kind: 'Pool' },
  { sym: 'MONTRA/HYPE', name: 'MONTRA / HYPE pool', kind: 'Pool' },
  { sym: 'KNTQ/USDC', name: 'KNTQ / USDC pool', kind: 'Pool' },
  { sym: 'vUSDC', name: 'USDC lending vault', kind: 'Vault' },
  { sym: 'vHYPE', name: 'HYPE lending vault', kind: 'Vault' },
  { sym: 'USDC', name: 'USDC', kind: 'Cash' },
  { sym: 'HYPE', name: 'HYPE', kind: 'Cash' },
];

export const ASSET_GROUPS = [
  { kind: 'Token', label: 'Elysium tokens' },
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
