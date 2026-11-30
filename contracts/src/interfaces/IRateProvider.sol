// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

/// @notice Prices one token held directly by a basket treasury, in the basket asset.
/// @dev A provider never reverts on a stale or paused source. It keeps returning its last value with
///      `live` false, so views keep working while the core closes everything that trusts the price.
interface IRateProvider {
    /// @return The token this provider prices. A basket checks it against the leg it is attached to.
    function token() external view returns (address);

    /// @return assetPerUnit Asset paid for 1e18 units of `token`, scaled to 1e18. Zero when there is no price.
    /// @return live True while the price is fresh, the source is open and the chain is healthy.
    function rate() external view returns (uint256 assetPerUnit, bool live);
}
