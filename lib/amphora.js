'use client';

import { useCallback, useEffect, useState } from 'react';
import { formatUnits } from 'viem';
import { publicClient } from './client';
import { FACTORY, ONCHAIN, factoryAbi, coreAbi, tokenAbi, poolAbi, vaultAbi } from './contracts';
import { BASKETS } from '../app/baskets';

const BPS = 10_000;
const ZERO = '0x0000000000000000000000000000000000000000';

export function fmt(v, dp = 4, decimals = 18) {
  if (v === undefined || v === null) return '0';
  const n = Number(formatUnits(BigInt(v), decimals));
  if (n === 0) return '0';
  if (n < 10 ** -dp) return `<${(10 ** -dp).toFixed(dp)}`;
  return n.toLocaleString('en-US', { maximumFractionDigits: dp });
}

const CONFIG_KEYS = [
  'mintPremiumBps', 'burnDiscountBps', 'expansionBps', 'creatorBps', 'feeBps',
  'bondLiquidityBps', 'maxBondDiscountBps', 'fillBonusBps', 'maxBondTerm', 'minBondTerm', 'initialPrice',
];

function toConfig(raw) {
  const out = {};
  CONFIG_KEYS.forEach((k, i) => {
    out[k] = raw[i];
  });
  return out;
}

async function readBasket(b) {
  const c = publicClient();
  const r = (address, abi, functionName, args = []) => c.readContract({ address, abi, functionName, args });
  const [name, symbol, supply, legsRaw, cfgRaw, active, backing, treasury, circulating, price, spot, pricesLive] = await Promise.all([
    r(b.token, tokenAbi, 'name'),
    r(b.token, tokenAbi, 'symbol'),
    r(b.token, tokenAbi, 'totalSupply'),
    r(b.core, coreAbi, 'legs'),
    r(b.core, coreAbi, 'config'),
    r(b.core, coreAbi, 'active'),
    r(b.core, coreAbi, 'backing').catch(() => 0n),
    r(b.core, coreAbi, 'treasuryValue'),
    r(b.core, coreAbi, 'circulating').catch(() => 0n),
    r(b.pool, poolAbi, 'price'),
    r(b.pool, poolAbi, 'spot'),
    r(b.core, coreAbi, 'pricesLive').catch(() => true),
  ]);
  const legNames = await Promise.all(legsRaw.map((l) => r(l.token, vaultAbi, 'symbol').catch(() => 'Position')));

  const weighted = legsRaw.reduce((s, l) => s + Number(l.weightBps), 0);
  const legs = legsRaw.map((l, i) => {
    const stock = l.rate !== ZERO;
    return {
      name: stock ? `${legNames[i]} stock token` : legNames[i],
      kind: stock ? 'Stock' : 'Vault',
      weight: Number(l.weightBps) / 100,
      token: l.token,
      rate: stock ? l.rate : null,
    };
  });
  const stocks = legs.filter((l) => l.kind === 'Stock').length;
  if (weighted < BPS) legs.push({ name: 'Cash in treasury', kind: 'Cash', weight: (BPS - weighted) / 100 });

  const config = toConfig(cfgRaw);
  return {
    slug: symbol.toLowerCase(),
    ticker: `$${symbol}`,
    symbol,
    name,
    shape: legsRaw.length === 0 ? 'cash' : legsRaw.length === 1 ? 'single' : 'weighted',
    blurb: legsRaw.length === 0
      ? 'Every deposit stays as cash in the treasury. The simplest basket to read.'
      : stocks
        ? `${legsRaw.length} position${legsRaw.length > 1 ? 's' : ''} including ${stocks} stock token${stocks > 1 ? 's' : ''}, plus cash, held as one token.`
        : `${legsRaw.length} vault position${legsRaw.length > 1 ? 's' : ''} plus cash, held as one token.`,
    legs,
    live: {
      ...b,
      config,
      active,
      supply,
      backing,
      treasury,
      circulating,
      price,
      spot,
      pricesLive,
      hasStocks: stocks > 0,
    },
  };
}

export async function fetchBaskets() {
  const c = publicClient();
  const count = await c.readContract({ address: FACTORY, abi: factoryAbi, functionName: 'basketsCount' });
  if (count === 0n) return [];
  const page = await c.readContract({ address: FACTORY, abi: factoryAbi, functionName: 'baskets', args: [0n, count] });
  return Promise.all(page.map(readBasket));
}

/// Baskets from the factory when it is set, otherwise the drafts. `reload` refreshes after a transaction.
export function useBaskets() {
  const [state, setState] = useState({ baskets: ONCHAIN ? [] : BASKETS, loading: ONCHAIN, error: null });
  const reload = useCallback(async () => {
    if (!ONCHAIN) return;
    try {
      const baskets = await fetchBaskets();
      setState({ baskets, loading: false, error: null });
    } catch {
      setState((s) => ({ ...s, loading: false, error: 'Could not reach Robinhood Chain. Try again in a moment.' }));
    }
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);
  return { ...state, reload, onchain: ONCHAIN };
}

export function useBasket(slug) {
  const { baskets, loading, error, reload, onchain } = useBaskets();
  return { basket: baskets.find((b) => b.slug === slug), loading, error, reload, onchain };
}

export function bondDiscountBps(config, termSeconds) {
  return (Number(config.maxBondDiscountBps) * termSeconds) / Number(config.maxBondTerm);
}
