// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {PoolManager} from "@uniswap/v4-core/src/PoolManager.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {AmphoraCore} from "../src/AmphoraCore.sol";
import {IRateProvider} from "../src/interfaces/IRateProvider.sol";
import {AmphoraToken} from "../src/AmphoraToken.sol";
import {StakedAmphora} from "../src/StakedAmphora.sol";
import {AmphoraBond} from "../src/AmphoraBond.sol";
import {V4ReservePool} from "../src/V4ReservePool.sol";
import {MockERC20, MockVault} from "./mocks/Mocks.sol";

/// @notice The full basket running on a real Uniswap V4 PoolManager.
contract V4ReservePoolTest is Test {
    MockERC20 weth;
    MockVault vault;
    PoolManager manager;
    AmphoraCore core;
    AmphoraToken token;
    StakedAmphora staked;
    V4ReservePool pool;
    AmphoraBond bond;

    address alice = makeAddr("alice");
    address carol = makeAddr("carol");

    function _deploy(uint16 mintPremium) internal {
        weth = new MockERC20("Wrapped Ether", "WETH");
        vault = new MockVault(IERC20(address(weth)));
        manager = new PoolManager(address(this));

        AmphoraCore.Leg[] memory legs = new AmphoraCore.Leg[](1);
        legs[0] = AmphoraCore.Leg({token: address(vault), rate: IRateProvider(address(0)), weightBps: 6000});
        AmphoraCore.Config memory c = AmphoraCore.Config({
            mintPremiumBps: mintPremium,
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
        core = new AmphoraCore(IERC20(address(weth)), legs, c, makeAddr("creator"), makeAddr("fee"), address(this));
        token = new AmphoraToken("Amphora", "AMP", address(core));
        staked = new StakedAmphora(IERC20(address(token)), address(core), "Staked Amphora", "sAMP");
        pool = new V4ReservePool(
            IPoolManager(address(manager)), IERC20(address(weth)), address(core), 3000, 60, 30 minutes, address(this)
        );
        pool.setToken(IERC20(address(token)));
        bond = new AmphoraBond(core, staked, "Amphora Bond", "bAMP");
        core.wire(token, staked, pool, address(bond));

        address[2] memory users = [alice, carol];
        for (uint256 i; i < 2; ++i) {
            weth.mint(users[i], 1000 ether);
            vm.startPrank(users[i]);
            weth.approve(address(core), type(uint256).max);
            weth.approve(address(bond), type(uint256).max);
            token.approve(address(core), type(uint256).max);
            vm.stopPrank();
        }
    }

    function setUp() public {
        vm.warp(1_700_000_000);
        _deploy(500);
    }

    function _firstBond() internal {
        vm.prank(alice);
        bond.bond(10 ether, 30 days, 0, alice);
    }

    function test_FirstBondInitializesV4Pool() public {
        assertFalse(pool.initialized());
        _firstBond();
        assertTrue(pool.initialized());
        assertGt(pool.liquidity(), 0);
        assertApproxEqRel(pool.spot(), 0.001 ether, 1e15);
        assertApproxEqRel(pool.price(), 0.001 ether, 1e15);
        // 5 WETH paired with 5000 tokens, full range.
        assertApproxEqRel(pool.tokenReserve(), 5000 ether, 1e15);
        assertApproxEqRel(core.circulating(), staked.totalSupply(), 1e15);
    }

    function test_PrimaryMintUsesTwap() public {
        _firstBond();
        vm.prank(carol);
        uint256 out = core.mint(1 ether, 0, carol);
        assertApproxEqRel(out, 1000 ether, 1e15);
        assertApproxEqRel(pool.spot(), 0.001 ether, 1e15); // pool untouched
    }

    function test_MintRoutesThroughV4WhenGateClosed() public {
        _deploy(20_000);
        _firstBond();
        uint256 spotBefore = pool.spot();
        vm.prank(carol);
        uint256 out = core.mint(1 ether, 1, carol);
        assertEq(token.balanceOf(carol), out);
        assertGt(out, 0);
        assertLt(out, 1000 ether); // curve plus the 0.3% pool fee
        assertGt(pool.spot(), spotBefore);
    }

    function test_SameBlockPriceMoveDoesNotMoveTwap() public {
        _firstBond();
        vm.warp(block.timestamp + 1 hours);
        pool.update();
        vm.warp(block.timestamp + 1 hours);
        pool.update();
        uint256 twapBefore = pool.price();

        // Carol gets tokens at the gate, then dumps them through the pool in the same block.
        vm.startPrank(carol);
        core.mint(3 ether, 0, carol);
        core.redeem(2500 ether, 0, carol);
        vm.stopPrank();

        assertLt(pool.spot(), twapBefore * 80 / 100); // spot crashed
        assertApproxEqRel(pool.price(), twapBefore, 1e12); // average did not move
    }

    function test_TwapFollowsSpotOverTime() public {
        _firstBond();
        vm.startPrank(carol);
        core.mint(3 ether, 0, carol);
        core.redeem(2500 ether, 0, carol);
        vm.stopPrank();
        uint256 newSpot = pool.spot();
        for (uint256 i; i < 6; ++i) {
            vm.warp(block.timestamp + 20 minutes);
            pool.update();
        }
        assertApproxEqRel(pool.price(), newSpot, 1e15);
    }

    function test_OnlyCoreTouchesThePosition() public {
        _firstBond();
        vm.expectRevert(V4ReservePool.NotCore.selector);
        pool.addLiquidity(1, 1);
        vm.expectRevert(V4ReservePool.NotCore.selector);
        pool.swap(true, 1, 0, carol);
        vm.expectRevert(V4ReservePool.NotManager.selector);
        pool.unlockCallback("");
    }

    function test_LaterBondsAddLiquidity() public {
        _firstBond();
        uint128 before = pool.liquidity();
        vm.warp(block.timestamp + 1 hours);
        vm.prank(carol);
        bond.bond(2 ether, 90 days, 0, carol);
        assertGt(pool.liquidity(), before);
    }
}
