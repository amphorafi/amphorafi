// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

/// @notice Staked basket token. One staked unit is worth one basket token at stake time, and balances
///         grow as the core funds rewards. Internally holders own shares; balance = shares * index.
contract StakedAmphora {
    using SafeERC20 for IERC20;

    IERC20 public immutable token;
    address public immutable core;
    string public name;
    string public symbol;
    uint8 public constant decimals = 18;

    /// @notice Basket tokens per share, scaled to 1e18. Only ever rises.
    uint256 public index = 1e18;
    uint256 public totalShares;
    mapping(address => uint256) public sharesOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    event Staked(address indexed from, address indexed to, uint256 amount, uint256 shares);
    event Unstaked(address indexed from, address indexed to, uint256 amount, uint256 shares);
    event Rewarded(uint256 amount, uint256 newIndex);

    error NotCore();
    error ZeroAmount();
    error InsufficientBalance();
    error InsufficientAllowance();

    constructor(IERC20 token_, address core_, string memory name_, string memory symbol_) {
        token = token_;
        core = core_;
        name = name_;
        symbol = symbol_;
    }

    // ---------------------------------------------------------------- views

    function balanceOf(address account) public view returns (uint256) {
        return Math.mulDiv(sharesOf[account], index, 1e18);
    }

    function totalSupply() public view returns (uint256) {
        return Math.mulDiv(totalShares, index, 1e18);
    }

    function toShares(uint256 amount, Math.Rounding r) public view returns (uint256) {
        return Math.mulDiv(amount, 1e18, index, r);
    }

    // ---------------------------------------------------------------- staking

    function stake(uint256 amount, address to) external returns (uint256 shares) {
        if (amount == 0) revert ZeroAmount();
        token.safeTransferFrom(msg.sender, address(this), amount);
        shares = toShares(amount, Math.Rounding.Floor);
        if (shares == 0) revert ZeroAmount();
        _mintShares(to, shares);
        emit Staked(msg.sender, to, amount, shares);
    }

    function unstake(uint256 amount, address to) external returns (uint256 shares) {
        if (amount == 0) revert ZeroAmount();
        shares = toShares(amount, Math.Rounding.Ceil);
        _burnShares(msg.sender, shares);
        token.safeTransfer(to, amount);
        emit Unstaked(msg.sender, to, amount, shares);
    }

    /// @notice Core stakes freshly minted tokens on behalf of `to` (creator, fee recipient, bonds).
    function stakeFor(address to, uint256 amount) external returns (uint256 shares) {
        if (msg.sender != core) revert NotCore();
        token.safeTransferFrom(msg.sender, address(this), amount);
        shares = toShares(amount, Math.Rounding.Floor);
        _mintShares(to, shares);
        emit Staked(msg.sender, to, amount, shares);
    }

    /// @notice Core has sent `amount` basket tokens here as rewards; spread them over every share.
    function notifyReward(uint256 amount) external {
        if (msg.sender != core) revert NotCore();
        if (totalShares == 0 || amount == 0) return;
        index += Math.mulDiv(amount, 1e18, totalShares);
        emit Rewarded(amount, index);
    }

    // ---------------------------------------------------------------- transfers

    function approve(address spender, uint256 value) external returns (bool) {
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transfer(address to, uint256 value) external returns (bool) {
        _move(msg.sender, to, toShares(value, Math.Rounding.Ceil));
        emit Transfer(msg.sender, to, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        if (allowed != type(uint256).max) {
            if (allowed < value) revert InsufficientAllowance();
            allowance[from][msg.sender] = allowed - value;
        }
        _move(from, to, toShares(value, Math.Rounding.Ceil));
        emit Transfer(from, to, value);
        return true;
    }

    /// @notice Move raw shares. Bonds use this so vesting tracks shares and keeps earned rewards.
    function transferShares(address to, uint256 shares) external returns (bool) {
        _move(msg.sender, to, shares);
        emit Transfer(msg.sender, to, Math.mulDiv(shares, index, 1e18));
        return true;
    }

    // ---------------------------------------------------------------- internal

    function _move(address from, address to, uint256 shares) internal {
        if (sharesOf[from] < shares) revert InsufficientBalance();
        unchecked {
            sharesOf[from] -= shares;
        }
        sharesOf[to] += shares;
    }

    function _mintShares(address to, uint256 shares) internal {
        totalShares += shares;
        sharesOf[to] += shares;
        emit Transfer(address(0), to, Math.mulDiv(shares, index, 1e18));
    }

    function _burnShares(address from, uint256 shares) internal {
        if (sharesOf[from] < shares) revert InsufficientBalance();
        unchecked {
            sharesOf[from] -= shares;
        }
        totalShares -= shares;
        emit Transfer(from, address(0), Math.mulDiv(shares, index, 1e18));
    }
}
