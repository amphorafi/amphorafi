import { defineChain } from 'viem';

// Robinhood Chain, same settings Shide uses.
export const ROBINHOOD_CHAIN_ID = 4663;
const rpc = (process.env.NEXT_PUBLIC_ROBINHOOD_RPC || 'https://rpc.mainnet.chain.robinhood.com').split(',').map((s) => s.trim()).filter(Boolean);
export const EXPLORER = (process.env.NEXT_PUBLIC_ROBINHOOD_EXPLORER_URL || 'https://robin.etherscan.io').replace(/\/$/, '');

export const robinhood = defineChain({
  id: ROBINHOOD_CHAIN_ID,
  name: 'Robinhood Chain',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: { default: { http: rpc } },
  blockExplorers: { default: { name: 'Explorer', url: EXPLORER } },
  contracts: { multicall3: { address: '0xcA11bde05977b3631167028862bE2a173976CA11' } },
});
