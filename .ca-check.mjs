import { createPublicClient, http, parseAbi } from 'viem';
const c = createPublicClient({ transport: http(process.env.ROBINHOOD_RPC_URL) });
const a = '0xad6dd8711046b3411ce11809e39f6c3dcda2ff7d';
const abi = parseAbi(['function name() view returns (string)', 'function symbol() view returns (string)', 'function totalSupply() view returns (uint256)', 'function decimals() view returns (uint8)']);
const r = (f) => c.readContract({ address: a, abi, functionName: f }).catch(() => null);
const [name, symbol, supply, dec] = await Promise.all(['name', 'symbol', 'totalSupply', 'decimals'].map(r));
console.log({ chain: await c.getChainId(), code: ((await c.getCode({ address: a })) || '').length, name, symbol, supply: supply && dec != null ? (supply / 10n ** BigInt(dec)).toString() : null });
