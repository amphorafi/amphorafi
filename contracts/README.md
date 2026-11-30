# Amphora contracts

Basket tokens on Robinhood Chain. Each basket is a token over a treasury of cash, ERC4626 vault legs and
stock token legs,
with a protocol owned Uniswap V4 market, mint and burn gates against backing, eight hour expansion into
staking, and vesting bonds.

| Contract | Role |
| --- | --- |
| `AmphoraFactory` | Deploys and registers baskets. No owner, no upgrades. |
| `AmphoraRegistry` | The leg list: vaults and rate providers a new basket may hold. Owned (use a multisig). |
| `ChainlinkStockRate` | Prices one stock token in WETH from its Chainlink feed and ETH / USD. |
| `AmphoraCore` | Treasury, mint and burn gates, expansion, bond issuance. |
| `AmphoraToken` | The basket token. Only its core mints. |
| `StakedAmphora` | Staked units that grow with rewards. |
| `AmphoraBond` | Bond positions as NFTs with linear vesting. |
| `V4ReservePool` | Full range V4 position and the time weighted price. |

## Stock token legs

A stock leg holds the token itself and values it through its rate provider. `ChainlinkStockRate` reads the
token's USD feed and the ETH / USD feed, and reports the price as live only while both are inside their age
limit (25 hours by default), the token's `oraclePaused()` flag is off, and, when a sequencer feed is set,
the sequencer has been up for an hour.

While any stock the treasury holds has no live price, backing is not trusted: mint and redeem route through
the pool, bonds revert with `PricesClosed`, and expansion skips the epoch. Feeds that follow US equity hours
24/5 go stale over the weekend; TSLA, NVDA, GOOGL and SNDK also have 24/7 feeds.

Bonds and mints arrive as WETH. Stock legs fill through `fill`: anyone sells the token to the treasury at the
live rate plus `fillBonusBps` (1% at most) while the leg sits more than 0.5% under its weight. `drain` is the
reverse when it sits more than 0.5% over. A primary redeem pays a proportional slice of the treasury, stock
tokens included, in kind.

The factory only accepts legs on the leg list, and a basket keeps the providers it was created with. Without
the list a creator could attach a vault or provider that reports any value and drain cash through the burn gate.

List a stock (token address from docs.robinhood.com/chain/contracts only):

```bash
TICKER=NVDA STOCK_TOKEN=0x... LEG_LIST=0x... forge script script/ListStock.s.sol --rpc-url robinhood --account deployer --broadcast
```

## Build and test

Dependencies come from npm (`npm install`). forge-std is a git submodule in `lib/` (`git submodule update --init`). Solidity 0.8.26.

```bash
forge test --offline
```

## Deploy

```bash
FEE_RECIPIENT=0x... forge script script/Deploy.s.sol --rpc-url robinhood --account deployer --broadcast
```

Local chain: `anvil --chain-id 4663`, then `script/DeployLocal.s.sol`.

Not audited. Do not put real funds in before an outside audit.
