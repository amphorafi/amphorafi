// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {PoolManager} from "@uniswap/v4-core/src/PoolManager.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {AmphoraCore} from "../src/AmphoraCore.sol";
import {IRateProvider} from "../src/interfaces/IRateProvider.sol";
import {AmphoraFactory} from "../src/AmphoraFactory.sol";
import {AmphoraRegistry} from "../src/AmphoraRegistry.sol";
import {CoreDeployer, TokenDeployer, PoolDeployer, BondDeployer} from "../src/factory/Deployers.sol";
import {MockERC20, MockVault} from "./mocks/Mocks.sol";

contract AmphoraFactoryTest is Test {
    MockERC20 weth;
    MockVault vault;
    PoolManager manager;
    AmphoraFactory factory;
    AmphoraRegistry legList;
    address protocol = makeAddr("protocol");
    address maker = makeAddr("maker");
    address buyer = makeAddr("buyer");

    function setUp() public {
        vm.warp(1_700_000_000);
        weth = new MockERC20("Wrapped Ether", "WETH");
        vault = new MockVault(IERC20(address(weth)));
        manager = new PoolManager(address(this));
        legList = new AmphoraRegistry(address(this));
        legList.listVault(address(vault), true);
        factory = new AmphoraFactory(
            IPoolManager(address(manager)),
            IERC20(address(weth)),
            protocol,
            500,
            legList,
            new CoreDeployer(),
            new TokenDeployer(),
            new PoolDeployer(),
            new BondDeployer()
        );
        weth.mint(maker, 100 ether);
        weth.mint(buyer, 100 ether);
    }

    function _config() internal pure returns (AmphoraCore.Config memory) {
        return AmphoraCore.Config({
            mintPremiumBps: 500,
            burnDiscountBps: 500,
            expansionBps: 30,
            creatorBps: 1000,
            feeBps: 0,
            bondLiquidityBps: 5000,
            maxBondDiscountBps: 1000,
            fillBonusBps: 30,
            maxBondTerm: 90 days,
            minBondTerm: 7 days,
            initialPrice: 0.001 ether
        });
    }

    function _legs() internal view returns (AmphoraCore.Leg[] memory legs) {
        legs = new AmphoraCore.Leg[](1);
        legs[0] = AmphoraCore.Leg({token: address(vault), rate: IRateProvider(address(0)), weightBps: 6000});
    }

    function _create(string memory symbol) internal returns (uint256 id, AmphoraFactory.Basket memory b) {
        vm.prank(maker);
        (id, b) = factory.createBasket("Amphora", symbol, _legs(), _config());
    }

    function test_CreateWiresEveryPart() public {
        (uint256 id, AmphoraFactory.Basket memory b) = _create("AMP");
        assertEq(id, 0);
        assertEq(factory.basketsCount(), 1);
        assertTrue(factory.isBasket(address(b.core)));
        assertEq(b.creator, maker);
        assertEq(b.core.creator(), maker);
        assertEq(b.core.feeRecipient(), protocol);
        assertEq(address(b.core.token()), address(b.token));
        assertEq(address(b.core.staked()), address(b.staked));
        assertEq(address(b.core.pool()), address(b.pool));
        assertEq(b.core.bond(), address(b.bond));
        assertEq(b.token.core(), address(b.core));
        assertEq(address(b.pool.token()), address(b.token));
        assertEq(b.token.symbol(), "AMP");
        assertEq(b.staked.symbol(), "sAMP");
        assertEq(b.bond.symbol(), "bAMP");
        assertFalse(b.core.active());
    }

    function test_ProtocolFeeIsSetByFactory() public {
        (, AmphoraFactory.Basket memory b) = _create("AMP");
        (,,,, uint16 feeBps,,,,,,) = b.core.config();
        assertEq(feeBps, 500);
    }

    function test_CreatedBasketRunsEndToEnd() public {
        (, AmphoraFactory.Basket memory b) = _create("AMP");
        vm.startPrank(maker);
        weth.approve(address(b.bond), type(uint256).max);
        b.bond.bond(10 ether, 30 days, 0, maker);
        vm.stopPrank();
        assertTrue(b.core.active());
        assertTrue(b.pool.initialized());

        vm.startPrank(buyer);
        weth.approve(address(b.core), type(uint256).max);
        uint256 out = b.core.mint(1 ether, 0, buyer);
        vm.stopPrank();
        assertApproxEqRel(out, 1000 ether, 1e15);
        assertEq(b.token.balanceOf(buyer), out);
    }

    function test_SymbolsAreUnique() public {
        _create("AMP");
        vm.prank(maker);
        vm.expectRevert(AmphoraFactory.SymbolTaken.selector);
        factory.createBasket("Other", "AMP", _legs(), _config());
    }

    function test_RulesAreBounded() public {
        AmphoraCore.Config memory c = _config();
        c.expansionBps = 101;
        vm.expectRevert(AmphoraFactory.ExpansionTooHigh.selector);
        factory.createBasket("Fast", "FAST", _legs(), c);

        c = _config();
        c.creatorBps = 2001;
        vm.expectRevert(AmphoraFactory.CreatorShareTooHigh.selector);
        factory.createBasket("Greedy", "GRDY", _legs(), c);

        AmphoraCore.Leg[] memory many = new AmphoraCore.Leg[](8);
        for (uint256 i; i < 8; ++i) {
            many[i] = AmphoraCore.Leg({token: address(vault), rate: IRateProvider(address(0)), weightBps: 100});
        }
        vm.expectRevert(AmphoraFactory.TooManyLegs.selector);
        factory.createBasket("Wide", "WIDE", many, _config());

        vm.expectRevert(AmphoraFactory.BadSymbol.selector);
        factory.createBasket("One", "X", _legs(), _config());

        c = _config();
        c.fillBonusBps = 101;
        vm.expectRevert(AmphoraFactory.FillBonusTooHigh.selector);
        factory.createBasket("Generous", "GNRS", _legs(), c);
    }

    function test_LegsMustBeListed() public {
        MockVault rogue = new MockVault(IERC20(address(weth)));
        AmphoraCore.Leg[] memory legs = new AmphoraCore.Leg[](2);
        legs[0] = _legs()[0];
        legs[1] = AmphoraCore.Leg({token: address(rogue), rate: IRateProvider(address(0)), weightBps: 1000});
        vm.prank(maker);
        vm.expectRevert(abi.encodeWithSelector(AmphoraFactory.LegNotListed.selector, 1));
        factory.createBasket("Rogue", "RGUE", legs, _config());

        // Delisting stops new baskets only.
        (, AmphoraFactory.Basket memory b) = _create("KEEP");
        legList.listVault(address(vault), false);
        vm.prank(maker);
        vm.expectRevert(abi.encodeWithSelector(AmphoraFactory.LegNotListed.selector, 0));
        factory.createBasket("Late", "LATE", _legs(), _config());
        assertEq(b.core.legs()[0].token, address(vault));
    }

    function test_OnlyOwnerEditsTheLegList() public {
        vm.prank(maker);
        vm.expectRevert();
        legList.listVault(maker, true);
    }

    function test_CashOnlyBasketHasNoLegs() public {
        vm.prank(maker);
        (, AmphoraFactory.Basket memory b) =
            factory.createBasket("Protocol basket", "TSL", new AmphoraCore.Leg[](0), _config());
        assertEq(b.core.legs().length, 0);
    }

    function test_RegistryPages() public {
        _create("AAA");
        _create("BBB");
        _create("CCC");
        AmphoraFactory.Basket[] memory page = factory.baskets(1, 5);
        assertEq(page.length, 2);
        assertEq(page[1].token.symbol(), "CCC");
        assertEq(factory.baskets(9, 5).length, 0);
    }

    function test_NobodyElseCanWire() public {
        (, AmphoraFactory.Basket memory b) = _create("AMP");
        vm.expectRevert(AmphoraCore.AlreadyWired.selector);
        vm.prank(address(factory));
        b.core.wire(b.token, b.staked, b.pool, address(b.bond));
        vm.expectRevert(AmphoraCore.NotDeployer.selector);
        b.core.wire(b.token, b.staked, b.pool, address(b.bond));
    }
}
