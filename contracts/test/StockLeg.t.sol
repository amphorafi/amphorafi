// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {AmphoraCore} from "../src/AmphoraCore.sol";
import {AmphoraToken} from "../src/AmphoraToken.sol";
import {StakedAmphora} from "../src/StakedAmphora.sol";
import {AmphoraBond} from "../src/AmphoraBond.sol";
import {IRateProvider} from "../src/interfaces/IRateProvider.sol";
import {ChainlinkStockRate, AggregatorV3Like} from "../src/rates/ChainlinkStockRate.sol";
import {MockERC20, MockVault, MockReservePool, MockFeed, MockStock} from "./mocks/Mocks.sol";

/// @notice A basket holding a stock token priced by Chainlink, next to cash and a vault.
contract StockLegTest is Test {
    MockERC20 weth;
    MockVault vault;
    MockStock nvda;
    MockFeed nvdaUsd;
    MockFeed ethUsd;
    ChainlinkStockRate rate;

    AmphoraCore core;
    AmphoraToken token;
    StakedAmphora staked;
    MockReservePool pool;
    AmphoraBond bond;

    address alice = makeAddr("alice");
    address carol = makeAddr("carol");
    address arb = makeAddr("arb");

    uint16 constant STOCK_W = 5000;
    uint16 constant VAULT_W = 2000;

    function setUp() public {
        vm.warp(1_700_000_000);
        weth = new MockERC20("Wrapped Ether", "WETH");
        vault = new MockVault(IERC20(address(weth)));
        nvda = new MockStock("NVIDIA", "NVDA");
        nvdaUsd = new MockFeed(8, 200e8); // $200
        ethUsd = new MockFeed(8, 4000e8); // $4000, so one NVDA is 0.05 WETH
        rate = new ChainlinkStockRate(
            address(nvda),
            AggregatorV3Like(address(nvdaUsd)),
            AggregatorV3Like(address(ethUsd)),
            AggregatorV3Like(address(0)),
            25 hours,
            25 hours
        );

        AmphoraCore.Leg[] memory legs = new AmphoraCore.Leg[](2);
        legs[0] = AmphoraCore.Leg({token: address(nvda), rate: rate, weightBps: STOCK_W});
        legs[1] = AmphoraCore.Leg({token: address(vault), rate: IRateProvider(address(0)), weightBps: VAULT_W});
        core = new AmphoraCore(
            IERC20(address(weth)), legs, _config(), makeAddr("creator"), makeAddr("fee"), address(this)
        );
        token = new AmphoraToken("Amphora", "AMP", address(core));
        staked = new StakedAmphora(IERC20(address(token)), address(core), "Staked Amphora", "sAMP");
        pool = new MockReservePool(IERC20(address(weth)));
        pool.setToken(IERC20(address(token)));
        bond = new AmphoraBond(core, staked, "Amphora Bond", "bAMP");
        core.wire(token, staked, pool, address(bond));

        address[3] memory users = [alice, carol, arb];
        for (uint256 i; i < 3; ++i) {
            weth.mint(users[i], 1000 ether);
            nvda.mint(users[i], 10_000 ether);
            vm.startPrank(users[i]);
            weth.approve(address(core), type(uint256).max);
            weth.approve(address(bond), type(uint256).max);
            nvda.approve(address(core), type(uint256).max);
            token.approve(address(core), type(uint256).max);
            vm.stopPrank();
        }
    }

    function _config() internal pure returns (AmphoraCore.Config memory) {
        return AmphoraCore.Config({
            mintPremiumBps: 500,
            burnDiscountBps: 500,
            expansionBps: 30,
            creatorBps: 1000,
            feeBps: 500,
            bondLiquidityBps: 5000,
            maxBondDiscountBps: 1000,
            fillBonusBps: 30,
            maxBondTerm: 90 days,
            minBondTerm: 7 days,
            initialPrice: 0.001 ether
        });
    }

    /// @dev 10 WETH bond: 5 to the pool, 5 to the treasury (1 into the vault, 4 as cash).
    function _firstBond() internal {
        vm.prank(alice);
        bond.bond(10 ether, 30 days, 0, alice);
    }

    function _fillToWeight() internal returns (uint256 used, uint256 out) {
        vm.prank(arb);
        (used, out) = core.fill(0, 1_000 ether, 0, arb);
    }

    // ------------------------------------------------------------ rate provider

    function test_RateIsStockOverEthInWeth() public view {
        (uint256 r, bool live) = rate.rate();
        assertEq(r, 0.05 ether);
        assertTrue(live);
    }

    function test_RateHandlesOtherFeedDecimals() public {
        MockFeed stock18 = new MockFeed(18, 200e18);
        MockFeed eth6 = new MockFeed(6, 4000e6);
        ChainlinkStockRate r2 = new ChainlinkStockRate(
            address(nvda),
            AggregatorV3Like(address(stock18)),
            AggregatorV3Like(address(eth6)),
            AggregatorV3Like(address(0)),
            1 hours,
            1 hours
        );
        (uint256 r,) = r2.rate();
        assertEq(r, 0.05 ether);
    }

    function test_StaleFeedKeepsValueButIsNotLive() public {
        vm.warp(block.timestamp + 25 hours + 1);
        (uint256 r, bool live) = rate.rate();
        assertEq(r, 0.05 ether);
        assertFalse(live);
        ethUsd.set(4000e8); // only one side refreshed
        (, live) = rate.rate();
        assertFalse(live);
        nvdaUsd.set(200e8);
        (, live) = rate.rate();
        assertTrue(live);
    }

    function test_PausedOracleIsNotLive() public {
        nvda.setPaused(true);
        (uint256 r, bool live) = rate.rate();
        assertEq(r, 0.05 ether);
        assertFalse(live);
    }

    function test_NoPriceIsZeroAndNotLive() public {
        nvdaUsd.set(0);
        (uint256 r, bool live) = rate.rate();
        assertEq(r, 0);
        assertFalse(live);
        nvdaUsd.set(-1);
        (r, live) = rate.rate();
        assertEq(r, 0);
        assertFalse(live);
    }

    function test_SequencerMustBeUpPastGrace() public {
        MockFeed seq = new MockFeed(0, 0); // 0 = up, started now
        ChainlinkStockRate r2 = new ChainlinkStockRate(
            address(nvda),
            AggregatorV3Like(address(nvdaUsd)),
            AggregatorV3Like(address(ethUsd)),
            AggregatorV3Like(address(seq)),
            25 hours,
            25 hours
        );
        (, bool live) = r2.rate();
        assertFalse(live); // inside the grace period
        vm.warp(block.timestamp + 1 hours + 1);
        nvdaUsd.set(200e8);
        ethUsd.set(4000e8);
        (, live) = r2.rate();
        assertTrue(live);
        seq.set(1); // down
        (, live) = r2.rate();
        assertFalse(live);
    }

    function test_ProviderRejectsTokensWithoutThePauseFlag() public {
        MockERC20 plain = new MockERC20("Plain", "PLN");
        vm.expectRevert();
        new ChainlinkStockRate(
            address(plain),
            AggregatorV3Like(address(nvdaUsd)),
            AggregatorV3Like(address(ethUsd)),
            AggregatorV3Like(address(0)),
            25 hours,
            25 hours
        );
    }

    // ------------------------------------------------------------ basket setup

    function test_LegMustMatchItsProvider() public {
        MockStock other = new MockStock("Other", "OTH");
        AmphoraCore.Leg[] memory legs = new AmphoraCore.Leg[](1);
        legs[0] = AmphoraCore.Leg({token: address(other), rate: rate, weightBps: 1000});
        vm.expectRevert(AmphoraCore.BadConfig.selector);
        new AmphoraCore(IERC20(address(weth)), legs, _config(), alice, alice, address(this));
    }

    function test_NoDuplicateLegs() public {
        AmphoraCore.Leg[] memory legs = new AmphoraCore.Leg[](2);
        legs[0] = AmphoraCore.Leg({token: address(nvda), rate: rate, weightBps: 1000});
        legs[1] = AmphoraCore.Leg({token: address(nvda), rate: rate, weightBps: 1000});
        vm.expectRevert(AmphoraCore.BadConfig.selector);
        new AmphoraCore(IERC20(address(weth)), legs, _config(), alice, alice, address(this));
    }

    function test_BondLeavesTheStockShareAsCash() public {
        _firstBond();
        assertEq(nvda.balanceOf(address(core)), 0);
        assertEq(vault.balanceOf(address(core)), 1 ether);
        assertEq(weth.balanceOf(address(core)), 4 ether);
        assertEq(core.treasuryValue(), 5 ether);
    }

    // ------------------------------------------------------------ fill and drain

    function test_FillBuysUpToWeightAtRatePlusBonus() public {
        _firstBond();
        uint256 wethBefore = weth.balanceOf(arb);
        (uint256 used, uint256 out) = _fillToWeight();
        // Target is half of 5 WETH: 2.5 WETH of NVDA = 50 NVDA. Paid 0.3% over the rate.
        assertEq(used, 50 ether);
        assertEq(out, 2.5075 ether);
        assertEq(nvda.balanceOf(address(core)), 50 ether);
        assertEq(weth.balanceOf(arb) - wethBefore, out);
        (uint256 v, bool live) = core.legValue(0);
        assertEq(v, 2.5 ether);
        assertTrue(live);

        vm.prank(arb);
        vm.expectRevert(AmphoraCore.AtWeight.selector);
        core.fill(0, 1 ether, 0, arb);
    }

    function test_FillStopsAtCashOnHand() public {
        _firstBond();
        nvdaUsd.set(2000e8); // ten times the price: 0.5 WETH per NVDA
        vm.prank(arb);
        // Target is still 2.5 WETH but only 4 WETH of cash; the fill stays inside both.
        (uint256 used, uint256 out) = core.fill(0, 100 ether, 0, arb);
        assertEq(used, 5 ether);
        assertLe(out, 4 ether);
    }

    function test_FillSlippageAndBadLegs() public {
        _firstBond();
        vm.startPrank(arb);
        vm.expectRevert(AmphoraCore.Slippage.selector);
        core.fill(0, 1 ether, 1 ether, arb);
        vm.expectRevert(AmphoraCore.NotPriced.selector);
        core.fill(1, 1 ether, 0, arb);
        vm.stopPrank();
    }

    function test_FillNeedsALivePrice() public {
        _firstBond();
        nvda.setPaused(true);
        vm.prank(arb);
        vm.expectRevert(AmphoraCore.PricesClosed.selector);
        core.fill(0, 1 ether, 0, arb);
    }

    function test_DrainSellsTheExcessAtRateLessBonus() public {
        _firstBond();
        _fillToWeight();
        nvdaUsd.set(240e8); // NVDA up 20%: 0.06 WETH
        (uint256 held,) = core.legValue(0);
        uint256 target = core.treasuryValue() * STOCK_W / 10_000;
        assertGt(held, target);

        uint256 wethBefore = weth.balanceOf(arb);
        vm.prank(arb);
        (uint256 assetIn, uint256 unitsOut) = core.drain(0, 10 ether, 0, arb);
        assertEq(wethBefore - weth.balanceOf(arb), assetIn);
        assertApproxEqAbs(unitsOut * 0.06 ether / 1e18, held - target, 1);
        assertApproxEqAbs(assetIn, (held - target) * 9970 / 10_000, 2);

        vm.prank(arb);
        vm.expectRevert(AmphoraCore.AtWeight.selector);
        core.drain(0, 1 ether, 0, arb);
    }

    function test_SmallDriftStaysInsideTheBand() public {
        _firstBond();
        _fillToWeight();
        nvdaUsd.set(200.8e8); // +0.4%: inside the band
        vm.startPrank(arb);
        vm.expectRevert(AmphoraCore.AtWeight.selector);
        core.drain(0, 1 ether, 0, arb);
        nvdaUsd.set(199.2e8); // -0.4%
        vm.expectRevert(AmphoraCore.AtWeight.selector);
        core.fill(0, 1 ether, 0, arb);
        nvdaUsd.set(195e8); // -2.5%: outside
        core.fill(0, 1 ether, 0, arb);
        vm.stopPrank();
    }

    function test_DrainRespectsMaxAssetIn() public {
        _firstBond();
        _fillToWeight();
        nvdaUsd.set(400e8);
        vm.prank(arb);
        (uint256 assetIn,) = core.drain(0, 0.1 ether, 0, arb);
        assertLe(assetIn, 0.1 ether);
    }

    // ------------------------------------------------------------ prices closed

    function test_UnheldStockDoesNotBlockTheBasket() public {
        _firstBond();
        vm.warp(block.timestamp + 2 days); // weekend: feeds stale, but nothing held yet
        assertTrue(core.pricesLive());
        vm.prank(carol);
        core.mint(1 ether, 0, carol);
        assertEq(token.balanceOf(carol), 1000 ether); // primary at the market price
    }

    function test_ClosedPricesRouteMintThroughThePool() public {
        _firstBond();
        _fillToWeight();
        nvda.setPaused(true);
        assertFalse(core.pricesLive());
        uint256 poolAssetBefore = pool.reserveAsset();
        vm.prank(carol);
        uint256 out = core.mint(1 ether, 0, carol);
        assertEq(pool.reserveAsset(), poolAssetBefore + 1 ether);
        assertLt(out, 1000 ether);
    }

    function test_ClosedPricesRouteRedeemThroughThePool() public {
        _firstBond();
        _fillToWeight();
        vm.prank(carol);
        core.mint(5 ether, 0, carol);
        vm.startPrank(carol);
        token.transfer(address(pool), 4000 ether);
        pool.swap(false, 4000 ether, 0, carol);
        vm.stopPrank();
        assertTrue(core.burnGateOpen(pool.price(), core.backing()));

        vm.warp(block.timestamp + 25 hours + 1); // stale
        uint256 supply = token.totalSupply();
        vm.prank(carol);
        core.redeem(500 ether, 0, carol);
        assertEq(token.totalSupply(), supply); // swapped, not burned at a stale backing
    }

    function test_ClosedPricesHoldBonds() public {
        _firstBond();
        _fillToWeight();
        nvda.setPaused(true);
        vm.prank(alice);
        vm.expectRevert(AmphoraCore.PricesClosed.selector);
        bond.bond(1 ether, 30 days, 0, alice);
    }

    function test_ClosedPricesSkipExpansion() public {
        _firstBond();
        _fillToWeight();
        vm.prank(carol);
        core.mint(1 ether, 0, carol);
        nvda.setPaused(true);
        uint256 supply = token.totalSupply();
        vm.warp(block.timestamp + 8 hours + 1);
        core.expand();
        assertEq(token.totalSupply(), supply);
        assertEq(core.lastEpoch(), uint64(1_700_000_000 + 8 hours)); // the epoch is spent
    }

    // ------------------------------------------------------------ redeem in kind

    function test_PrimaryRedeemPaysAProportionalSlice() public {
        _firstBond();
        _fillToWeight();
        vm.prank(carol);
        core.mint(5 ether, 0, carol);
        vm.startPrank(carol);
        token.transfer(address(pool), 4000 ether);
        pool.swap(false, 4000 ether, 0, carol);
        vm.stopPrank();

        uint256 back = core.backing();
        assertTrue(core.burnGateOpen(pool.price(), back));
        uint256 total = core.treasuryValue();
        (uint256 stockValue,) = core.legValue(0);
        uint256 nvdaBefore = nvda.balanceOf(carol);

        vm.prank(carol);
        uint256 out = core.redeem(1000 ether, 0, carol);
        assertApproxEqAbs(out, 1000 ether * back / 1e18, 3);
        uint256 nvdaOut = nvda.balanceOf(carol) - nvdaBefore;
        assertApproxEqAbs(nvdaOut * 0.05 ether / 1e18, out * stockValue / total, 1e6);
        assertApproxEqRel(core.backing(), back, 1e12); // other holders keep their backing
    }
}
