// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {PoolManager} from "@uniswap/v4-core/src/PoolManager.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {AmphoraCore} from "../src/AmphoraCore.sol";
import {IRateProvider} from "../src/interfaces/IRateProvider.sol";
import {AmphoraFactory} from "../src/AmphoraFactory.sol";
import {AmphoraRegistry} from "../src/AmphoraRegistry.sol";
import {CoreDeployer, TokenDeployer, PoolDeployer, BondDeployer} from "../src/factory/Deployers.sol";
import {MockWETH, MockVault, MockStock, MockFeed} from "../test/mocks/Mocks.sol";
import {IRateProvider} from "../src/interfaces/IRateProvider.sol";
import {ChainlinkStockRate, AggregatorV3Like} from "../src/rates/ChainlinkStockRate.sol";

/// @notice Local chain only (anvil). Deploys mocks, a PoolManager, the factory and two baskets, and
///         opens $AMP with a first bond so the app has live data to read.
contract DeployLocal is Script {
    function run() external {
        require(block.chainid == 4663 || block.chainid == 31337, "local only");
        address me = msg.sender;
        vm.startBroadcast();
        MockWETH weth = new MockWETH();
        MockVault vault = new MockVault(IERC20(address(weth)));
        PoolManager manager = new PoolManager(me);
        AmphoraRegistry legList = new AmphoraRegistry(me);
        legList.listVault(address(vault), true);
        AmphoraFactory factory = new AmphoraFactory(
            IPoolManager(address(manager)),
            IERC20(address(weth)),
            me,
            500,
            legList,
            new CoreDeployer(),
            new TokenDeployer(),
            new PoolDeployer(),
            new BondDeployer()
        );

        AmphoraCore.Config memory c = AmphoraCore.Config({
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
            initialPrice: 0.0001 ether
        });
        (, AmphoraFactory.Basket memory t) = factory.createBasket("Amphora", "AMP", new AmphoraCore.Leg[](0), c);

        AmphoraCore.Leg[] memory legs = new AmphoraCore.Leg[](1);
        legs[0] = AmphoraCore.Leg({token: address(vault), rate: IRateProvider(address(0)), weightBps: 6000});
        factory.createBasket("Stable family", "STBL", legs, c);

        address nvda = _stockBasket(factory, legList, weth, address(vault), c, me);

        weth.deposit{value: 5 ether}();
        weth.approve(address(t.bond), type(uint256).max);
        t.bond.bond(2 ether, 30 days, 0, me);
        weth.approve(address(t.core), type(uint256).max);
        t.core.mint(1 ether, 0, me);
        vm.stopBroadcast();

        console2.log("FACTORY", address(factory));
        console2.log("WETH", address(weth));
        console2.log("VAULT", address(vault));
        console2.log("LEG_LIST", address(legList));
        console2.log("NVDA", nvda);
    }

    /// @dev A stock token with Chainlink style feeds (NVDA at $200, ETH at $4000), listed and placed in a
    ///      basket next to the vault, bonded and filled to its weight.
    function _stockBasket(
        AmphoraFactory factory,
        AmphoraRegistry legList,
        MockWETH weth,
        address vault,
        AmphoraCore.Config memory c,
        address me
    ) internal returns (address) {
        MockStock nvda = new MockStock("NVIDIA", "NVDA");
        ChainlinkStockRate nvdaRate = new ChainlinkStockRate(
            address(nvda),
            AggregatorV3Like(address(new MockFeed(8, 200e8))),
            AggregatorV3Like(address(new MockFeed(8, 4000e8))),
            AggregatorV3Like(address(0)),
            25 hours,
            25 hours
        );
        legList.listRate(nvdaRate);

        AmphoraCore.Leg[] memory mixed = new AmphoraCore.Leg[](2);
        mixed[0] = AmphoraCore.Leg({token: address(nvda), rate: nvdaRate, weightBps: 5000});
        mixed[1] = AmphoraCore.Leg({token: vault, rate: IRateProvider(address(0)), weightBps: 2000});
        (, AmphoraFactory.Basket memory m) = factory.createBasket("Compute leaders", "CMPT", mixed, c);
        weth.deposit{value: 1 ether}();
        weth.approve(address(m.bond), type(uint256).max);
        m.bond.bond(1 ether, 30 days, 0, me);
        nvda.mint(me, 100 ether);
        nvda.approve(address(m.core), type(uint256).max);
        m.core.fill(0, 100 ether, 0, me);
        return address(nvda);
    }
}
