'use client';

import { publicClient } from './client';

/// Run wallet steps in order, waiting for each receipt. `onStep(i, label, hash)` reports progress.
/// Each step: { label, address, abi, functionName, args, value, skip }.
export async function runSteps(wallet, steps, onStep) {
  const pc = publicClient();
  const hashes = [];
  const todo = steps.filter((s) => !s.skip);
  for (let i = 0; i < todo.length; i++) {
    const s = todo[i];
    onStep?.(i, todo.length, s.label, null);
    const hash = await wallet.writeContract({
      address: s.address,
      abi: s.abi,
      functionName: s.functionName,
      args: s.args,
      value: s.value,
    });
    onStep?.(i, todo.length, s.label, hash);
    const receipt = await pc.waitForTransactionReceipt({ hash });
    if (receipt.status !== 'success') throw new Error(`${s.label} did not go through.`);
    hashes.push(hash);
  }
  return hashes;
}

/// Short, human message for a wallet or contract error.
export function friendly(e) {
  const msg = `${e?.shortMessage || e?.message || ''}`;
  if (e?.code === 4001 || /reject|denied|cancel/i.test(msg)) return 'You declined it in the wallet.';
  if (/Slippage/i.test(msg)) return 'The price moved before your order landed. Try again.';
  if (/BondBelowBacking/i.test(msg)) return 'Bonds pause while the price sits below backing.';
  if (/NotActive/i.test(msg)) return 'This basket opens after its first bond.';
  if (/insufficient funds|exceeds balance|InsufficientBalance/i.test(msg)) return 'Not enough balance for this.';
  if (/SymbolTaken/i.test(msg)) return 'That ticker is already in use.';
  if (/PricesClosed/i.test(msg)) return 'Stock prices are closed right now. This resumes when they reopen.';
  if (/LegNotListed/i.test(msg)) return 'One of these positions cannot join a basket yet.';
  if (/FillBonusTooHigh/i.test(msg)) return 'The rebalancing reward is above the 1% limit.';
  return msg.split('\n')[0] || 'Something went wrong. Try again.';
}
