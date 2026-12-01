import { defineChain } from 'viem';

// Elysium, gas in HYPE.
export const ELYSIUM_CHAIN_ID = 99901;
const rpc = (process.env.NEXT_PUBLIC_ELYSIUM_RPC || 'https://rpc.elysium.kinetiq.xyz').split(',').map((s) => s.trim()).filter(Boolean);
export const EXPLORER = (process.env.NEXT_PUBLIC_ELYSIUM_EXPLORER_URL || 'https://elysium.kinetiq.xyz/explorer').replace(/\/$/, '');

export const elysium = defineChain({
  id: ELYSIUM_CHAIN_ID,
  name: 'Elysium',
  nativeCurrency: { name: 'HYPE', symbol: 'HYPE', decimals: 18 },
  rpcUrls: { default: { http: rpc } },
  blockExplorers: { default: { name: 'Elysium Explorer', url: EXPLORER } },
  contracts: { multicall3: { address: '0xcA11bde05977b3631167028862bE2a173976CA11' } },
});
