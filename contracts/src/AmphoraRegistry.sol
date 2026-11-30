// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IRateProvider} from "./interfaces/IRateProvider.sol";

/// @title AmphoraRegistry
/// @notice The list of legs a new basket may hold: ERC4626 vaults over the asset, and tokens with an
///         approved rate provider. The factory checks every leg against it at creation. A basket keeps
///         the vaults and providers it was created with, so changes here never touch an existing basket.
/// @dev Without this list a creator could attach a vault or provider that reports any value it likes,
///      open the burn gate and drain the cash other people bonded in.
contract AmphoraRegistry is Ownable2Step {
    mapping(address vault => bool) public vaultListed;
    mapping(address token => IRateProvider) public rateOf;

    event VaultListed(address indexed vault, bool listed);
    event RateListed(address indexed token, address rate);

    error ZeroAddress();

    constructor(address owner_) Ownable(owner_) {}

    function listVault(address vault, bool listed) external onlyOwner {
        if (vault == address(0)) revert ZeroAddress();
        vaultListed[vault] = listed;
        emit VaultListed(vault, listed);
    }

    /// @notice Approve `rate` for the token it prices. Replaces the provider new baskets will use.
    function listRate(IRateProvider rate) external onlyOwner {
        address t = rate.token();
        if (t == address(0)) revert ZeroAddress();
        rateOf[t] = rate;
        emit RateListed(t, address(rate));
    }

    function delistRate(address token) external onlyOwner {
        delete rateOf[token];
        emit RateListed(token, address(0));
    }

    /// @notice True when a leg of `token` priced by `rate` may go into a new basket. `rate` zero means a vault.
    function allowed(address token, address rate) external view returns (bool) {
        if (rate == address(0)) return vaultListed[token];
        return rate == address(rateOf[token]);
    }
}
