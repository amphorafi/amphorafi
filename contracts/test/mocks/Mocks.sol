// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ERC4626} from "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {IReservePool} from "../../src/interfaces/IReservePool.sol";

contract MockERC20 is ERC20 {
    constructor(string memory n, string memory s) ERC20(n, s) {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

/// @dev WETH stand in for local chains: wrap with `deposit`.
contract MockWETH is ERC20 {
    constructor() ERC20("Wrapped Ether", "WETH") {}

    function deposit() external payable {
        _mint(msg.sender, msg.value);
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

/// @dev Plain ERC4626 vault. `gain` simulates yield by minting asset into the vault.
contract MockVault is ERC4626 {
    constructor(IERC20 asset_) ERC20("Mock vault", "mVLT") ERC4626(asset_) {}
}

/// @dev Constant product pool standing in for the Uniswap V4 position. Every token and asset it holds
///      is protocol owned liquidity. No fee, no TWAP: tests only.
contract MockReservePool is IReservePool {
    using SafeERC20 for IERC20;

    IERC20 public token;
    IERC20 public immutable asset;
    uint256 public reserveToken;
    uint256 public reserveAsset;

    constructor(IERC20 asset_) {
        asset = asset_;
    }

    function setToken(IERC20 token_) external {
        require(address(token) == address(0), "set");
        token = token_;
    }

    function update() external {}

    function price() external view returns (uint256) {
        return reserveToken == 0 ? 0 : Math.mulDiv(reserveAsset, 1e18, reserveToken);
    }

    function tokenReserve() external view returns (uint256) {
        return reserveToken;
    }

    function addLiquidity(uint256 tokenAmount, uint256 assetAmount) external {
        reserveToken += tokenAmount;
        reserveAsset += assetAmount;
    }

    function swap(bool assetToToken, uint256 amountIn, uint256 minOut, address to) external returns (uint256 out) {
        if (assetToToken) {
            out = Math.mulDiv(reserveToken, amountIn, reserveAsset + amountIn);
            reserveAsset += amountIn;
            reserveToken -= out;
            token.safeTransfer(to, out);
        } else {
            out = Math.mulDiv(reserveAsset, amountIn, reserveToken + amountIn);
            reserveToken += amountIn;
            reserveAsset -= out;
            asset.safeTransfer(to, out);
        }
        require(out >= minOut, "slippage");
    }
}

/// @dev Chainlink style feed with a settable answer and timestamps.
contract MockFeed {
    uint8 public immutable decimals;
    int256 public answer;
    uint256 public startedAt;
    uint256 public updatedAt;

    constructor(uint8 decimals_, int256 answer_) {
        decimals = decimals_;
        set(answer_);
    }

    function set(int256 answer_) public {
        answer = answer_;
        startedAt = block.timestamp;
        updatedAt = block.timestamp;
    }

    function setRound(int256 answer_, uint256 startedAt_, uint256 updatedAt_) external {
        answer = answer_;
        startedAt = startedAt_;
        updatedAt = updatedAt_;
    }

    function latestRoundData() external view returns (uint80, int256, uint256, uint256, uint80) {
        return (1, answer, startedAt, updatedAt, 1);
    }
}

/// @dev Robinhood Chain stock token stand in: plain 18 decimal ERC20 with the ERC-8056 pause flag.
contract MockStock is ERC20 {
    bool public oraclePaused;

    constructor(string memory n, string memory s) ERC20(n, s) {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function setPaused(bool p) external {
        oraclePaused = p;
    }
}
