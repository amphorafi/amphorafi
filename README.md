<div align="center">

<img src="public/amphora-mark.svg" width="72" alt="Amphora" />

# Amphora

**Your whole basket, in one vessel.**

One token for any basket of assets you pick. Stock tokens, pool liquidity and vaults, carried together on Robinhood Chain.

[![CI](https://github.com/amphorafi/amphorafi/actions/workflows/ci.yml/badge.svg)](https://github.com/amphorafi/amphorafi/actions/workflows/ci.yml)
[![Robinhood Chain](https://img.shields.io/badge/Robinhood%20Chain-4663-ff6a2b?style=flat-square)](https://robin.etherscan.io)
[![Solidity](https://img.shields.io/badge/Solidity-0.8.26-363636?style=flat-square&logo=solidity)](contracts)
[![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs)](app)
[![Tests](https://img.shields.io/badge/forge%20tests-58%20passing-b5d15a?style=flat-square)](contracts/test)
[![License: MIT](https://img.shields.io/badge/License-MIT-ffbe3b?style=flat-square)](LICENSE)
[![Follow on X](https://img.shields.io/badge/@amphorafi-000000?style=flat-square&logo=x)](https://x.com/amphorafi)

<br />

<img src=".github/assets/hero.png" alt="Amphora landing page" width="100%" />

</div>

<br />

## What it is

An amphora carried many goods in one sealed vessel. Amphora does the same for onchain assets.

A **basket** is a single ERC20 token backed by a treasury of positions at set weights: Robinhood Chain stock tokens, an ETH / USDC pool position, ERC4626 lending vaults and cash. You hold one token. The basket keeps what is inside it, and its own Uniswap V4 market keeps it tradable from the first block.

Anyone can open a basket. Every basket runs under the same fixed rules, and no one can change them after launch.

## How a basket works

| | |
| --- | --- |
| **Mint** | Pay in ETH. Above the backing gate, new tokens are issued at the 30 minute average price and your ETH joins the treasury. Below it, the order swaps through the pool. |
| **Hold** | One token stands for every position. The reserve fills legs that sit under their weight and drains legs that sit over it. |
| **Stake** | Every eight hours the basket expands into staking. Staked units grow as rewards land. |
| **Bond** | Trade ETH for discounted tokens that vest over 7 to 90 days. Each bond is an NFT and stays staked while it vests. |
| **Exit** | Burn against the backing gate for a proportional slice of the treasury, stock tokens included, in kind. |

## $AMP

$AMP is the protocol basket: the basket Amphora runs for itself. Holders share in app fees under the same rules as any other basket. No special mint, no admin key over its treasury.

<table>
  <tr>
    <td width="50%"><img src=".github/assets/explore.png" alt="Explore baskets" /></td>
    <td width="50%"><img src=".github/assets/basket.png" alt="Basket page" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Explore every basket</sub></td>
    <td align="center"><sub>Mint, stake, bond or exit from one panel</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src=".github/assets/create.png" alt="Create a basket" /></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><sub>Open your own basket in four steps</sub></td>
  </tr>
</table>

## Contracts

| Contract | Role |
| --- | --- |
| [`AmphoraFactory`](contracts/src/AmphoraFactory.sol) | Deploys and registers baskets. No owner, no upgrades. |
| [`AmphoraRegistry`](contracts/src/AmphoraRegistry.sol) | The leg list: vaults and price sources a new basket may hold. |
| [`AmphoraCore`](contracts/src/AmphoraCore.sol) | Treasury, mint and burn gates, expansion, bond issuance. |
| [`AmphoraToken`](contracts/src/AmphoraToken.sol) | The basket token. Only its core mints. |
| [`StakedAmphora`](contracts/src/StakedAmphora.sol) | Staked units that grow with rewards. |
| [`AmphoraBond`](contracts/src/AmphoraBond.sol) | Bond positions as NFTs with linear vesting. |
| [`V4ReservePool`](contracts/src/V4ReservePool.sol) | Full range Uniswap V4 position and the time weighted price. |
| [`ChainlinkStockRate`](contracts/src/rates/ChainlinkStockRate.sol) | Prices a stock token in WETH from its Chainlink feeds. |

Stock legs are priced only while their feeds are fresh and the token's oracle is unpaused. While any held stock has no live price, backing is not trusted: mints and exits route through the pool, bonds pause and expansion skips the epoch. More in [contracts/README.md](contracts/README.md).

## Repository

```
amphora
├── app/                  Next.js app router
│   ├── page.js           landing
│   ├── (app)/            explore, basket, create, portfolio
│   ├── learn/            how baskets work
│   └── components/       vessel, charts, motion, wallet
├── lib/                  chain client, contract reads, transaction steps, ABIs
├── contracts/            Foundry project
│   ├── src/              protocol contracts
│   ├── script/           deploy and leg listing scripts
│   └── test/             forge tests
└── scripts/              ABI export
```

## Run it locally

```bash
git clone --recurse-submodules https://github.com/amphorafi/amphorafi.git
cd amphorafi
```

**App**

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [localhost:3600](http://localhost:3600). Without a factory address the app shows its draft baskets. Set `NEXT_PUBLIC_AMPHORA_FACTORY` and everything reads from the chain. Every variable is described in [.env.example](.env.example).

**Contracts**

```bash
cd contracts
npm install
forge build --offline
forge test --offline
```

After changing a contract, refresh the app ABIs with `npm run abi` from the root.

**Local chain**

```bash
anvil --chain-id 4663
```

```bash
cd contracts
forge script script/DeployLocal.s.sol --rpc-url http://127.0.0.1:8545 --unlocked --sender 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 --broadcast
```

The script deploys mocks, a pool manager, the factory and two baskets, and opens $AMP with a first bond. Point the app at it with `NEXT_PUBLIC_AMPHORA_FACTORY`, `NEXT_PUBLIC_ROBINHOOD_RPC` and `ROBINHOOD_RPC_URL` set to `http://127.0.0.1:8545`, then run `npm run dev:local` (port 3601) beside the normal dev server.

## Deploy

```bash
cd contracts
export ROBINHOOD_RPC=https://rpc.mainnet.chain.robinhood.com
FEE_RECIPIENT=0x... forge script script/Deploy.s.sol --rpc-url robinhood --account deployer --broadcast
```

List a stock token before baskets can hold it. Use addresses from [docs.robinhood.com/chain/contracts](https://docs.robinhood.com/chain/contracts) only.

```bash
TICKER=NVDA STOCK_TOKEN=0x... LEG_LIST=0x... forge script script/ListStock.s.sol --rpc-url robinhood --account deployer --broadcast
```

## Security

The contracts have not been audited yet. Do not put real funds in before an outside audit. To report a vulnerability, open a private advisory under the repository's Security tab. See [SECURITY.md](SECURITY.md).

A basket is not a stock ETF or a fund share. There is no promised yield or guaranteed return, and contracts and markets can lose money.

## License

[MIT](LICENSE)

<div align="center">
<br />
<a href="https://x.com/amphorafi">X</a> · <a href="https://github.com/amphorafi/amphorafi">GitHub</a>
</div>
