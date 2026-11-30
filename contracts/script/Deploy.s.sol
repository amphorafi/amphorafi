// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {AmphoraCore} from "../src/AmphoraCore.sol";
import {AmphoraFactory} from "../src/AmphoraFactory.sol";
import {AmphoraRegistry} from "../src/AmphoraRegistry.sol";
import {CoreDeployer, TokenDeployer, PoolDeployer, BondDeployer} from "../src/factory/Deployers.sol";

/// @notice Deploys the Amphora factory on Robinhood Chain and, if asked, the $AMP protocol basket.
///
/// Dry run (no broadcast):
///   forge script script/Deploy.s.sol --offline
/// Real deploy (signs with a keystore account, never a raw key in the shell):
///   forge script script/Deploy.s.sol --rpc-url robinhood --account deployer --broadcast
///
/// Env:
///   FEE_RECIPIENT      protocol fee wallet (required)
///   POOL_MANAGER       Uniswap V4 PoolManager (default: Robinhood Chain)
///   WETH               wrapped ether (default: Robinhood Chain)
///   PROTOCOL_FEE_BPS   share of each expansion to the protocol (default 500 = 5%)
///   CREATE_AMPHORA      true to also create the $AMP basket (cash only, no legs)
///   LEG_LIST_OWNER     owner of the leg list (default: the deploying account). Use a multisig.
///
/// List stock tokens afterwards with script/ListStock.s.sol.
contract Deploy is Script {
    address constant RH_POOL_MANAGER = 0x8366a39CC670B4001A1121B8F6A443A643e40951;
    address constant RH_WETH = 0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73;

    function run() external returns (AmphoraFactory factory) {
        address feeRecipient = vm.envAddress("FEE_RECIPIENT");
        address manager = vm.envOr("POOL_MANAGER", RH_POOL_MANAGER);
        address weth = vm.envOr("WETH", RH_WETH);
        uint16 feeBps = uint16(vm.envOr("PROTOCOL_FEE_BPS", uint256(500)));
        bool createAmphora = vm.envOr("CREATE_AMPHORA", false);

        vm.startBroadcast();
        AmphoraRegistry legList = new AmphoraRegistry(vm.envOr("LEG_LIST_OWNER", msg.sender));
        console2.log("AmphoraRegistry (leg list)", address(legList));
        factory = new AmphoraFactory(
            IPoolManager(manager),
            IERC20(weth),
            feeRecipient,
            feeBps,
            legList,
            new CoreDeployer(),
            new TokenDeployer(),
            new PoolDeployer(),
            new BondDeployer()
        );
        console2.log("AmphoraFactory", address(factory));

        if (createAmphora) {
            AmphoraCore.Config memory c = AmphoraCore.Config({
                mintPremiumBps: 500,
                burnDiscountBps: 500,
                expansionBps: 30,
                creatorBps: 1000,
                feeBps: 0, // set by the factory
                bondLiquidityBps: 5000,
                maxBondDiscountBps: 1000,
                fillBonusBps: 30,
                maxBondTerm: 90 days,
                minBondTerm: 7 days,
                initialPrice: 0.0001 ether
            });
            (uint256 id, AmphoraFactory.Basket memory b) =
                factory.createBasket("Amphora", "AMP", new AmphoraCore.Leg[](0), c);
            console2.log("Basket id", id);
            console2.log("Core", address(b.core));
            console2.log("Token $AMP", address(b.token));
            console2.log("Staked", address(b.staked));
            console2.log("Pool", address(b.pool));
            console2.log("Bond", address(b.bond));
        }
        vm.stopBroadcast();
    }
}
