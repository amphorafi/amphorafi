import factoryAbi from './abi/AmphoraFactory.json';
import coreAbi from './abi/AmphoraCore.json';
import tokenAbi from './abi/AmphoraToken.json';
import stakedAbi from './abi/StakedAmphora.json';
import bondAbi from './abi/AmphoraBond.json';
import poolAbi from './abi/V4ReservePool.json';
import vaultAbi from './abi/ERC4626.json';
import legListAbi from './abi/AmphoraRegistry.json';

export { factoryAbi, coreAbi, tokenAbi, stakedAbi, bondAbi, poolAbi, vaultAbi, legListAbi };

const addr = (v) => (/^0x[a-fA-F0-9]{40}$/.test((v || '').trim()) ? v.trim() : null);

// The factory is the single source of truth. While it is empty the app shows its draft baskets.
export const FACTORY = addr(process.env.NEXT_PUBLIC_AMPHORA_FACTORY);
export const WETH = addr(process.env.NEXT_PUBLIC_WETH) || '0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73';
export const ONCHAIN = Boolean(FACTORY);

const addrMap = (raw) => {
  try {
    return Object.fromEntries(Object.entries(JSON.parse(raw || '{}')).filter(([, v]) => addr(v)));
  } catch {
    return {};
  }
};

// ERC4626 vaults that take WETH, keyed by the asset picker symbol, e.g. {"vUSDC":"0x..."}.
export const VAULTS = addrMap(process.env.NEXT_PUBLIC_AMPHORA_VAULTS);

// Robinhood Chain stock tokens, keyed by ticker, e.g. {"NVDA":"0x..."}. Take addresses from
// docs.robinhood.com/chain/contracts. Their price source is read from the factory's leg list on deploy.
export const STOCKS = addrMap(process.env.NEXT_PUBLIC_AMPHORA_STOCKS);

/// The on chain address for an asset picker symbol, or null when it cannot go into a basket yet.
export const legAddress = (sym) => VAULTS[sym] || STOCKS[sym] || null;

export const wethAbi = [
  { type: 'function', name: 'deposit', stateMutability: 'payable', inputs: [], outputs: [] },
  { type: 'function', name: 'balanceOf', stateMutability: 'view', inputs: [{ name: 'a', type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'allowance', stateMutability: 'view', inputs: [{ name: 'o', type: 'address' }, { name: 's', type: 'address' }], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'approve', stateMutability: 'nonpayable', inputs: [{ name: 's', type: 'address' }, { name: 'v', type: 'uint256' }], outputs: [{ type: 'bool' }] },
];
