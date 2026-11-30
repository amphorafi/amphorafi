// Copy for the landing page. Kept here so the layout file stays readable.

export const LEDGER = [
  {
    act: 'Mint',
    you: 'Send a supported asset.',
    contract: 'Issues new basket tokens when the price sits above backing. Otherwise it swaps through the pool.',
    hold: 'Basket token',
  },
  {
    act: 'Stake',
    you: 'Deposit basket tokens.',
    contract: 'Holds them one to one and adds funded rewards at each eight hour mark.',
    hold: 'Staked basket',
  },
  {
    act: 'Bond',
    you: 'Pay now and pick a vesting period.',
    contract: 'Adds your payment to the reserve, stakes your discounted tokens and releases them in a straight line.',
    hold: 'Bond position',
  },
  {
    act: 'Exit',
    you: 'Unstake, then redeem or swap.',
    contract: 'Burns against the reserve when the price sits below the floor. Otherwise it swaps through the pool.',
    hold: 'Reserve asset',
  },
];

export const SHAPES = [
  {
    no: 'Fig. 2a',
    title: 'Single',
    text: 'One working position is the whole basket. The simplest reserve to read.',
    pattern: 'uuuuuu uuuuuu uuuuuu uuuuuu vvvvvv vvvvvv',
  },
  {
    no: 'Fig. 2b',
    title: 'Weighted',
    text: 'Up to seven legs, each with a fixed weight set on day one.',
    pattern: 'uuuuuu uuuuuu tttttt ttttoo oooooo ssssvv',
  },
  {
    no: 'Fig. 2c',
    title: 'Grouped',
    text: 'Similar positions held as two groups, marked on their own and against a shared target.',
    pattern: 'uuuuuu uuuuuu tttsss tttsss tttsss tttsss',
  },
  {
    no: 'Fig. 2d',
    title: 'Cash family',
    text: 'One cash asset with up to three vaults that take it in and pay it out.',
    pattern: 'uuuuuu uuuuuu bbbbbb bbbbbb svsvsv vsvsvs',
  },
];

export const POINTS = [
  { k: '24/7', title: 'Stock tokens never close', text: 'Robinhood Chain trades stock tokens through the night and over the weekend. A basket should keep pace.' },
  { k: 'Mark', title: 'Honest after hours prices', text: 'When the exchange is shut, a basket shows its estimate and how sure it is. It never pretends the market is open.' },
  { k: 'Move', title: 'One token, any app', text: 'A basket is a plain token. Hold it, send it, or use it in other apps on the chain.' },
];

export const NOTES = [
  ['Not an ETF.', 'A basket token is not a fund share and is not regulated as one.'],
  ['Rewards come from new issuance.', 'Staking rewards are newly minted tokens. They dilute holders who do not stake.'],
  ['No promised yield.', 'We will not show an APY we cannot back with the reserve.'],
  ['Reserves hold the basket token too.', 'Part of what backs a basket is its own token sitting in the pool.'],
  ['Markets close, tokens do not.', 'Underlying stocks keep exchange hours. Prices outside them are estimates.'],
  ['Contracts can fail.', 'Smart contracts carry risk, and funds put into them can be lost.'],
];
