// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {AmphoraCore} from "../src/AmphoraCore.sol";
import {IRateProvider} from "../src/interfaces/IRateProvider.sol";
import {AmphoraToken} from "../src/AmphoraToken.sol";
import {StakedAmphora} from "../src/StakedAmphora.sol";
import {AmphoraBond} from "../src/AmphoraBond.sol";
import {MockERC20, MockVault, MockReservePool} from "./mocks/Mocks.sol";

contract AmphoraTest is Test {
    MockERC20 weth;
    MockVault vault;
    AmphoraCore core;
    AmphoraToken token;
    StakedAmphora staked;
    MockReservePool pool;
    AmphoraBond bond;

    address creator = makeAddr("creator");
    address fee = makeAddr("fee");
    address alice = makeAddr("alice");
    address carol = makeAddr("carol");

    function _config(uint16 mintPremium) internal pure returns (AmphoraCore.Config memory c) {
        c = AmphoraCore.Config({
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
    }

    function _deploy(uint16 mintPremium) internal {
        weth = new MockERC20("Wrapped Ether", "WETH");
        vault = new MockVault(IERC20(address(weth)));
        AmphoraCore.Leg[] memory legs = new AmphoraCore.Leg[](1);
        legs[0] = AmphoraCore.Leg({token: address(vault), rate: IRateProvider(address(0)), weightBps: 6000});
        core = new AmphoraCore(IERC20(address(weth)), legs, _config(mintPremium), creator, fee, address(this));
        token = new AmphoraToken("Amphora", "AMP", address(core));
        staked = new StakedAmphora(IERC20(address(token)), address(core), "Staked Amphora", "sAMP");
        pool = new MockReservePool(IERC20(address(weth)));
        pool.setToken(IERC20(address(token)));
        bond = new AmphoraBond(core, staked, "Amphora Bond", "bAMP");
        core.wire(token, staked, pool, address(bond));

        for (uint256 i; i < 2; ++i) {
            address u = i == 0 ? alice : carol;
            weth.mint(u, 1000 ether);
            vm.startPrank(u);
            weth.approve(address(core), type(uint256).max);
            weth.approve(address(bond), type(uint256).max);
            token.approve(address(core), type(uint256).max);
            token.approve(address(staked), type(uint256).max);
            vm.stopPrank();
        }
    }

    function _firstBond() internal returns (uint256 id) {
        vm.prank(alice);
        id = bond.bond(10 ether, 30 days, 0, alice);
    }

    function setUp() public {
        _deploy(500);
    }

    // ------------------------------------------------------------ activation and bonds

    function test_FirstBondActivatesAndSeedsPool() public {
        assertFalse(core.active());
        uint256 id = _firstBond();
        assertTrue(core.active());
        assertEq(bond.ownerOf(id), alice);
        // Half the payment paired at the initial price, half into the treasury.
        assertEq(pool.price(), 0.001 ether);
        assertEq(core.treasuryValue(), 5 ether);
        assertEq(vault.balanceOf(address(core)), 3 ether); // 60% leg weight
        // 30 day term on a 90 day max with 10% max discount: 3.33% off.
        uint256 bondPrice = 0.001 ether * (10_000 - 333) / 10_000;
        assertApproxEqRel(staked.balanceOf(address(bond)), 10 ether * 1e18 / bondPrice, 1e15);
    }

    function test_BondVestsInAStraightLine() public {
        uint256 id = _firstBond();
        (uint128 shares,,,) = bond.positions(id);
        vm.warp(block.timestamp + 15 days);
        assertApproxEqAbs(bond.claimableShares(id), shares / 2, 1);
        vm.prank(alice);
        bond.claim(id);
        vm.warp(block.timestamp + 15 days);
        vm.prank(alice);
        bond.claim(id);
        assertEq(staked.sharesOf(alice), shares);
        vm.expectRevert();
        bond.ownerOf(id); // retired after the last claim
    }

    function test_OnlyOwnerClaims() public {
        uint256 id = _firstBond();
        vm.warp(block.timestamp + 10 days);
        vm.prank(carol);
        vm.expectRevert(AmphoraBond.NotOwner.selector);
        bond.claim(id);
    }

    function test_BondTermBounds() public {
        vm.prank(alice);
        vm.expectRevert(AmphoraCore.BadTerm.selector);
        bond.bond(1 ether, 1 days, 0, alice);
    }

    // ------------------------------------------------------------ mint gate

    function test_PrimaryMintAboveGateRaisesBacking() public {
        _firstBond();
        uint256 before = core.backing();
        vm.prank(carol);
        uint256 out = core.mint(1 ether, 0, carol);
        assertEq(out, 1000 ether); // issued at the 0.001 market price
        assertEq(token.balanceOf(carol), 1000 ether);
        assertGt(core.backing(), before);
        assertEq(pool.price(), 0.001 ether); // the pool was not touched
    }

    function test_MintSwapsWhenGateClosed() public {
        _deploy(20_000); // gate needs price above 3x backing, so it stays closed
        assertFalse(core.mintGateOpen(0.001 ether, 0.0005 ether));
        _firstBond();
        uint256 poolAssetBefore = pool.reserveAsset();
        vm.prank(carol);
        uint256 out = core.mint(1 ether, 1, carol);
        assertGt(out, 0);
        assertEq(pool.reserveAsset(), poolAssetBefore + 1 ether);
        assertLt(out, 1000 ether); // paid through the curve
    }

    function test_MintSlippageReverts() public {
        _firstBond();
        vm.prank(carol);
        vm.expectRevert(AmphoraCore.Slippage.selector);
        core.mint(1 ether, 1001 ether, carol);
    }

    function test_InactiveBasketRejectsMint() public {
        vm.prank(carol);
        vm.expectRevert(AmphoraCore.NotActive.selector);
        core.mint(1 ether, 0, carol);
    }

    // ------------------------------------------------------------ burn gate

    function test_RedeemBurnsAtBackingBelowGate() public {
        _firstBond();
        vm.prank(carol);
        core.mint(5 ether, 0, carol);
        // Carol dumps into the pool directly, pushing the price far below backing.
        vm.startPrank(carol);
        token.transfer(address(pool), 4000 ether);
        pool.swap(false, 4000 ether, 0, carol);
        vm.stopPrank();

        uint256 back = core.backing();
        assertTrue(core.burnGateOpen(pool.price(), back));
        uint256 supplyBefore = token.totalSupply();
        uint256 wethBefore = weth.balanceOf(carol);

        vm.prank(carol);
        uint256 out = core.redeem(1000 ether, 0, carol);
        assertApproxEqAbs(out, 1000 ether * back / 1e18, 2);
        assertEq(weth.balanceOf(carol) - wethBefore, out);
        assertEq(token.totalSupply(), supplyBefore - 1000 ether);
        assertApproxEqRel(core.backing(), back, 1e12); // other holders keep their backing
    }

    function test_RedeemSwapsWhenGateClosed() public {
        _firstBond();
        vm.prank(carol);
        core.mint(1 ether, 0, carol);
        uint256 supplyBefore = token.totalSupply();
        vm.prank(carol);
        uint256 out = core.redeem(100 ether, 0, carol);
        assertGt(out, 0);
        assertEq(token.totalSupply(), supplyBefore); // swapped, not burned
    }

    // ------------------------------------------------------------ staking and expansion

    function test_StakeAndUnstakeOneToOne() public {
        _firstBond();
        vm.startPrank(carol);
        core.mint(1 ether, 0, carol);
        staked.stake(500 ether, carol);
        assertEq(staked.balanceOf(carol), 500 ether);
        staked.unstake(500 ether, carol);
        vm.stopPrank();
        assertEq(token.balanceOf(carol), 1000 ether);
        assertEq(staked.balanceOf(carol), 0);
    }

    function test_ExpansionPaysStakersCreatorAndFee() public {
        _firstBond();
        vm.prank(carol);
        core.mint(1 ether, 0, carol);
        vm.prank(carol);
        staked.stake(1000 ether, carol);

        uint256 supply = token.totalSupply();
        uint256 indexBefore = staked.index();
        vm.warp(block.timestamp + 8 hours + 1);
        core.expand();

        uint256 minted = supply * 30 / 10_000;
        assertApproxEqAbs(token.totalSupply() - supply, minted, 2);
        assertGt(staked.index(), indexBefore);
        assertGt(staked.balanceOf(carol), 1000 ether);
        assertApproxEqRel(staked.balanceOf(creator), minted * 1000 / 10_000, 1e12);
        assertApproxEqRel(staked.balanceOf(fee), minted * 500 / 10_000, 1e12);
        // Staked tokens are always fully covered.
        assertGe(token.balanceOf(address(staked)), staked.totalSupply());
    }

    function test_ExpansionSettlesIdleEpochsOnce() public {
        _firstBond();
        uint256 supply = token.totalSupply();
        vm.warp(block.timestamp + 3 * 8 hours + 5);
        core.expand();
        assertApproxEqAbs(token.totalSupply() - supply, supply * 90 / 10_000, 3);
        uint256 after1 = token.totalSupply();
        core.expand(); // nothing new to settle
        assertEq(token.totalSupply(), after1);
    }

    function test_NoExpansionBelowBacking() public {
        _firstBond();
        vm.prank(carol);
        core.mint(5 ether, 0, carol);
        vm.startPrank(carol);
        token.transfer(address(pool), 4000 ether);
        pool.swap(false, 4000 ether, 0, carol);
        vm.stopPrank();
        uint256 supply = token.totalSupply();
        vm.warp(block.timestamp + 8 hours + 1);
        core.expand();
        assertEq(token.totalSupply(), supply);
    }

    function test_BondedSharesEarnWhileVesting() public {
        uint256 id = _firstBond();
        uint256 value0 = bond.claimable(id);
        vm.warp(block.timestamp + 8 hours + 1);
        core.expand();
        vm.warp(block.timestamp + 30 days);
        (uint128 shares,,,) = bond.positions(id);
        assertGt(bond.claimable(id), shares); // index rose above 1
        assertGe(bond.claimable(id), value0);
    }

    // ------------------------------------------------------------ roles and wiring

    function test_RolesMoveOnlyByHolder() public {
        vm.prank(carol);
        vm.expectRevert(AmphoraCore.NotCreator.selector);
        core.moveCreator(carol);
        vm.prank(creator);
        core.moveCreator(carol);
        assertEq(core.creator(), carol);
    }

    function test_WireOnlyOnce() public {
        vm.expectRevert(AmphoraCore.AlreadyWired.selector);
        core.wire(token, staked, pool, address(bond));
    }

    function test_OnlyCoreMints() public {
        vm.expectRevert(AmphoraToken.NotCore.selector);
        token.mint(carol, 1);
        vm.expectRevert(StakedAmphora.NotCore.selector);
        staked.notifyReward(1);
    }
}
