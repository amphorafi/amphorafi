// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

/// @notice The market under a basket token: protocol owned liquidity in a token / asset pool.
/// @dev The production adapter wraps a Uniswap V4 position on Robinhood Chain. `price` MUST be
///      manipulation resistant (a TWAP or equivalent), because the core uses it to open the mint and
///      burn gates and to decide when expansion is eligible.
interface IReservePool {
    /// @notice Record the current pool price into the time weighted average. Anyone can call it; the
    ///         core calls it at the start of every action so a price moved in the same block counts for nothing.
    function update() external;

    /// @return Asset paid for one whole basket token, scaled to 1e18.
    function price() external view returns (uint256);

    /// @return Basket tokens held inside the protocol owned position. They are not circulating.
    function tokenReserve() external view returns (uint256);

    /// @notice Swap through the pool. The caller transfers `amountIn` to this contract first.
    /// @param assetToToken True to buy basket tokens with the asset, false to sell them.
    function swap(bool assetToToken, uint256 amountIn, uint256 minOut, address to) external returns (uint256 out);

    /// @notice Add protocol owned liquidity. The caller transfers both amounts to this contract first.
    function addLiquidity(uint256 tokenAmount, uint256 assetAmount) external;
}
