// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Script, console2} from "forge-std/Script.sol";
import {ChainlinkStockRate, AggregatorV3Like} from "../src/rates/ChainlinkStockRate.sol";
import {AmphoraRegistry} from "../src/AmphoraRegistry.sol";

/// @notice Deploys a ChainlinkStockRate for one Robinhood Chain stock token and puts it on the leg list.
///
///   TICKER=NVDA STOCK_TOKEN=0x... LEG_LIST=0x... \
///   forge script script/ListStock.s.sol --rpc-url robinhood --account deployer --broadcast
///
/// Env:
///   TICKER            one of the tickers below (picks the Chainlink feed)
///   STOCK_TOKEN       the stock token. Take it from docs.robinhood.com/chain/contracts only: a token with
///                     the same name or ticker at another address is not a Robinhood stock token.
///   LEG_LIST          AmphoraRegistry address. Leave empty to deploy the provider without listing it.
///   FEED_24_7         true to use the 24/7 feed where one exists (TSLA, NVDA, GOOGL, SNDK)
///   STOCK_MAX_AGE     seconds (default 25 hours: the 24 hour heartbeat plus one hour)
///   ETH_MAX_AGE       seconds (default 25 hours)
///   SEQUENCER_FEED    Chainlink L2 sequencer uptime feed. None is published for Robinhood Chain yet.
///
/// Feeds from Chainlink's Robinhood Chain list (all 8 decimals, 24 hour heartbeat, 0.5% deviation).
/// Stock feeds without 24/7 follow US equity hours 24/5, so their price goes stale over the weekend and
/// the basket waits for it.
contract ListStock is Script {
    address constant ETH_USD = 0x78F3556b67E17Df817D51Ef5a990cDaF09E8d3A9;

    function feedOf(string memory t, bool allWeek) public pure returns (address) {
        bytes32 h = keccak256(bytes(t));
        if (allWeek) {
            if (h == keccak256("TSLA")) return 0x39eDf5ef54150A30d2C4F1b982FbB8f93050BC37;
            if (h == keccak256("NVDA")) return 0x321A36e441DfBadA01Aa6f9884F14a344E133D1F;
            if (h == keccak256("GOOGL")) return 0x53e040D2C8c9278cBc4b702328aC652068a0E063;
            if (h == keccak256("SNDK")) return 0x7FA2c251b345b8492C039a59a42b38603a05Ed9b;
        }
        if (h == keccak256("AAPL")) return 0x6B22A786bAa607d76728168703a39Ea9C99f2cD0;
        if (h == keccak256("MSFT")) return 0x45C3C877C15E6BA2EBB19eA114Ea508d14C1Af2E;
        if (h == keccak256("NVDA")) return 0x379EC4f7C378F34a1B47E4F3cbeBCbAC3E8E9F15;
        if (h == keccak256("AMZN")) return 0xD5a1508ceD74c084eBf3cBe853e2C968fB2a651C;
        if (h == keccak256("GOOGL")) return 0xF6f373a037c30F0e5010d854385cA89185AE638b;
        if (h == keccak256("META")) return 0x7C38C00C30BEe9378381E7B6135d7283356D71b1;
        if (h == keccak256("TSLA")) return 0x4A1166a659A55625345e9515b32adECea5547C38;
        if (h == keccak256("AMD")) return 0x943A29E7ae51A4798823ca9eEd2ed533B2A22C72;
        if (h == keccak256("PLTR")) return 0x820ABedFF239034956B7A9d2F0a331f9F075eB4c;
        if (h == keccak256("COIN")) return 0xA3a468A452940B7D6b69991207B508c609a98Ef2;
        if (h == keccak256("SPY")) return 0x319724394D3A0e3669269846abE664Cd621f9f6A;
        if (h == keccak256("QQQ")) return 0x80901d846d5D7B030F26B480776EE3b29374C2ae;
        if (h == keccak256("ORCL")) return 0x0e6a64a2B58A6693a531E6c555f3A5d042eEA844;
        if (h == keccak256("MSTR")) return 0x396118bdFB181e6240E74D243F266B061c0edc3D;
        if (h == keccak256("TSM")) return 0x874cF94aa8eC88Fd9560094dD065f2fB3E41Fc2F;
        if (h == keccak256("MU")) return 0x425EEFdCf05ed6526C3cE61Af99429A228a6d596;
        if (h == keccak256("INTC")) return 0x3f390C5C24628Ac7C489515402235FeAD71D1913;
        if (h == keccak256("ASML")) return 0xB4106147E8cce40b7d46124090d373A71b70f87D;
        if (h == keccak256("BABA")) return 0x62Cc8F9b5f56a33c9C8A60c8B92779f523c4E984;
        if (h == keccak256("CRCL")) return 0x6652eDf64bA3731C4F2D3ce821A0Fb1f1f6b482a;
        if (h == keccak256("CRWV")) return 0xe1b3aABCAFAd1c94708dc1367dcfF8Aa4407487C;
        if (h == keccak256("RKLB")) return 0x045477BF65Aef6f4F2386ad0164579e48381CC74;
        if (h == keccak256("IONQ")) return 0x22EfeC4919baf55F360E0EDee4AbEB26DE4971eb;
        if (h == keccak256("RGTI")) return 0x2A045cF1C49c61c166C036d2f06FA2D2d984f765;
        if (h == keccak256("NBIS")) return 0xE1D87B116Ba0fe898998f1D140339D1fA1E09705;
        if (h == keccak256("SNDK")) return 0xfb133Fa4B7b385802B693a293606682Df47109A3;
        if (h == keccak256("GME")) return 0x27C71df6A64fB476468EdF256CF72c038baB5B67;
        if (h == keccak256("DELL")) return 0x1C6c8cADBe02E19129c39dDB92281cE4c0bf206b;
        if (h == keccak256("CLSK")) return 0x810c12D3a554Bc47fd39597Fe3b3AAC4941F50eF;
        if (h == keccak256("EWY")) return 0xEFdf54610B62A7753Ec30bDc380847c12D32e1D1;
        if (h == keccak256("SLV")) return 0x209b73908e92Ae021826eD79609845451Ecba2ce;
        if (h == keccak256("USO")) return 0x75a9c76Ef439e2C7c2E5a34Ab105EcFe3766431c;
        if (h == keccak256("SGOV")) return 0xa0DF4ee0fFf975306345875E3548Fcc519577A11;
        if (h == keccak256("SPCX")) return 0xB265810950ba6c5C0Ff821c9963014a56fD8Bffb;
        if (h == keccak256("USAR")) return 0xA994d3684e8400A6c8078226925779FdeE682DD9;
        return address(0);
    }

    function run() external returns (ChainlinkStockRate rate) {
        string memory ticker = vm.envString("TICKER");
        address stock = vm.envAddress("STOCK_TOKEN");
        address feed = feedOf(ticker, vm.envOr("FEED_24_7", false));
        require(feed != address(0), "no Chainlink feed for this ticker");
        uint32 stockAge = uint32(vm.envOr("STOCK_MAX_AGE", uint256(25 hours)));
        uint32 ethAge = uint32(vm.envOr("ETH_MAX_AGE", uint256(25 hours)));
        address seq = vm.envOr("SEQUENCER_FEED", address(0));
        address list = vm.envOr("LEG_LIST", address(0));

        vm.startBroadcast();
        rate = new ChainlinkStockRate(
            stock, AggregatorV3Like(feed), AggregatorV3Like(ETH_USD), AggregatorV3Like(seq), stockAge, ethAge
        );
        if (list != address(0)) AmphoraRegistry(list).listRate(rate);
        vm.stopBroadcast();

        (uint256 r, bool live) = rate.rate();
        console2.log(ticker, "rate provider", address(rate));
        console2.log("WETH per token (1e18)", r);
        console2.log("live", live);
    }
}
