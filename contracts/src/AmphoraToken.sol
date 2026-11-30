// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @notice A basket token. Only its core can mint or burn, and the core is fixed at deploy.
contract AmphoraToken is ERC20 {
    address public immutable core;

    error NotCore();

    constructor(string memory name_, string memory symbol_, address core_) ERC20(name_, symbol_) {
        core = core_;
    }

    modifier onlyCore() {
        if (msg.sender != core) revert NotCore();
        _;
    }

    function mint(address to, uint256 amount) external onlyCore {
        _mint(to, amount);
    }

    /// @notice Burns tokens the core already holds. The core never burns from other wallets.
    function burn(uint256 amount) external onlyCore {
        _burn(msg.sender, amount);
    }
}
