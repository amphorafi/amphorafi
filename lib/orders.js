// Quotes and wallet steps for each action on a live basket. Pure functions, easy to test.
import { WETH, wethAbi, coreAbi, tokenAbi, stakedAbi, bondAbi } from './contracts';

const BPS = 10_000n;
const E18 = 10n ** 18n;
const POOL_FEE = 9_970n; // 0.3% pool fee
const SLIP_PRIMARY = 9_900n; // 1% room for the average to move
const SLIP_POOL = 9_700n; // 3% room on a pool route

/// Quote an action. Returns { out, minOut, primary, note } with 18 decimal bigints.
export function quote(tab, amount, live, termSeconds) {
  if (!amount || amount <= 0n) return null;
  const { price, spot, backing, config, active } = live;
  // While a held stock price is closed the basket trusts no backing: orders use the pool and bonds wait.
  const open = live.pricesLive !== false;
  const premium = BigInt(config.mintPremiumBps);
  const discount = BigInt(config.burnDiscountBps);

  if (tab === 'Mint') {
    if (!active) return { blocked: 'Minting opens after the first bond.' };
    const primary = open && price * BPS > backing * (BPS + premium);
    const out = primary ? (amount * E18) / price : (((amount * E18) / spot) * POOL_FEE) / BPS;
    return { out, minOut: (out * (primary ? SLIP_PRIMARY : SLIP_POOL)) / BPS, primary };
  }
  if (tab === 'Exit') {
    if (!active) return { blocked: 'Exits open after the first bond.' };
    const primary = open && price * BPS < backing * (BPS - discount);
    const out = primary ? (amount * backing) / E18 : (((amount * spot) / E18) * POOL_FEE) / BPS;
    return { out, minOut: (out * (primary ? SLIP_PRIMARY : SLIP_POOL)) / BPS, primary, inKind: primary && live.hasStocks };
  }
  if (tab === 'Bond') {
    const p = active ? price : BigInt(config.initialPrice);
    const disc = (BigInt(config.maxBondDiscountBps) * BigInt(termSeconds)) / BigInt(config.maxBondTerm);
    const bondPrice = (p * (BPS - disc)) / BPS;
    if (active && !open) return { blocked: 'Bonds resume when token prices refresh.' };
    if (active && bondPrice < backing) return { blocked: 'Bonds pause while the price sits below backing.' };
    const out = (amount * E18) / bondPrice;
    return { out, minOut: (out * SLIP_PRIMARY) / BPS, primary: true, discountBps: disc, bondPrice };
  }
  return { out: amount, minOut: amount, primary: true };
}

/// Wallet steps for an action. `pay` is 'HYPE' or 'WHYPE'. `allowances` holds current approvals.
export function steps({ tab, mode, pay, amount, minOut, termSeconds, live, account, allowances }) {
  const wrap = { label: 'Wrap HYPE', address: WETH, abi: wethAbi, functionName: 'deposit', args: [], value: amount };
  const approve = (label, token, abi, spender, have) => ({
    label,
    address: token,
    abi,
    functionName: 'approve',
    args: [spender, amount],
    skip: have >= amount,
  });

  if (tab === 'Mint') {
    return [
      { ...wrap, skip: pay !== 'HYPE' },
      approve('Approve WHYPE', WETH, wethAbi, live.core, allowances.wethCore),
      { label: 'Mint', address: live.core, abi: coreAbi, functionName: 'mint', args: [amount, minOut, account] },
    ];
  }
  if (tab === 'Bond') {
    return [
      { ...wrap, skip: pay !== 'HYPE' },
      approve('Approve WHYPE', WETH, wethAbi, live.bond, allowances.wethBond),
      { label: 'Bond', address: live.bond, abi: bondAbi, functionName: 'bond', args: [amount, BigInt(termSeconds), minOut, account] },
    ];
  }
  if (tab === 'Stake' && mode === 'Unstake') {
    return [{ label: 'Unstake', address: live.staked, abi: stakedAbi, functionName: 'unstake', args: [amount, account] }];
  }
  if (tab === 'Stake') {
    return [
      approve('Approve token', live.token, tokenAbi, live.staked, allowances.tokenStaked),
      { label: 'Stake', address: live.staked, abi: stakedAbi, functionName: 'stake', args: [amount, account] },
    ];
  }
  return [
    approve('Approve token', live.token, tokenAbi, live.core, allowances.tokenCore),
    { label: 'Exit', address: live.core, abi: coreAbi, functionName: 'redeem', args: [amount, minOut, account] },
  ];
}
