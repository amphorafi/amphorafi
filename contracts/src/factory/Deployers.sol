// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {AmphoraCore} from "../AmphoraCore.sol";
import {AmphoraToken} from "../AmphoraToken.sol";
import {StakedAmphora} from "../StakedAmphora.sol";
import {AmphoraBond} from "../AmphoraBond.sol";
import {V4ReservePool} from "../V4ReservePool.sol";

// Each deployer carries the creation code of one part, so the factory itself stays small.
// They hold no state and no rights: whatever they create is wired by the address passed in.

contract CoreDeployer {
    function deploy(
        IERC20 asset,
        AmphoraCore.Leg[] calldata legs,
        AmphoraCore.Config calldata config,
        address creator,
        address feeRecipient,
        address wirer
    ) external returns (AmphoraCore) {
        return new AmphoraCore(asset, legs, config, creator, feeRecipient, wirer);
    }
}

contract TokenDeployer {
    function deploy(string calldata name, string calldata symbol, address core)
        external
        returns (AmphoraToken token, StakedAmphora staked)
    {
        token = new AmphoraToken(name, symbol, core);
        staked =
            new StakedAmphora(IERC20(address(token)), core, string.concat("Staked ", name), string.concat("s", symbol));
    }
}

contract PoolDeployer {
    function deploy(
        IPoolManager manager,
        IERC20 asset,
        address core,
        uint24 fee,
        int24 tickSpacing,
        uint32 window,
        address setter
    ) external returns (V4ReservePool) {
        return new V4ReservePool(manager, asset, core, fee, tickSpacing, window, setter);
    }
}

contract BondDeployer {
    function deploy(AmphoraCore core, StakedAmphora staked, string calldata name, string calldata symbol)
        external
        returns (AmphoraBond)
    {
        return new AmphoraBond(core, staked, string.concat(name, " Bond"), string.concat("b", symbol));
    }
}
