// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {IUnlockCallback} from "@uniswap/v4-core/src/interfaces/callback/IUnlockCallback.sol";
import {IHooks} from "@uniswap/v4-core/src/interfaces/IHooks.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {PoolId, PoolIdLibrary} from "@uniswap/v4-core/src/types/PoolId.sol";
import {Currency} from "@uniswap/v4-core/src/types/Currency.sol";
import {BalanceDelta} from "@uniswap/v4-core/src/types/BalanceDelta.sol";
import {ModifyLiquidityParams, SwapParams} from "@uniswap/v4-core/src/types/PoolOperation.sol";
import {StateLibrary} from "@uniswap/v4-core/src/libraries/StateLibrary.sol";
import {TickMath} from "@uniswap/v4-core/src/libraries/TickMath.sol";
import {CurrencySettler} from "@uniswap/v4-core/test/utils/CurrencySettler.sol";
import {LiquidityAmounts} from "@uniswap/v4-core/test/utils/LiquidityAmounts.sol";
import {IReservePool} from "./interfaces/IReservePool.sol";

/// @title V4ReservePool
/// @notice The protocol owned market of one basket: a full range Uniswap V4 position in a token / asset
///         pool with no hook. Only the core can add liquidity or route swaps through it.
/// @dev `price` is a time weighted average built from checkpoints. Each `update` adds the previous spot
///      price times the seconds it stood, so a price pushed inside one block adds nothing until a later
///      block, and the average covers between one and two windows of history.
contract V4ReservePool is IReservePool, IUnlockCallback {
    using PoolIdLibrary for PoolKey;
    using StateLibrary for IPoolManager;
    using CurrencySettler for Currency;

    IPoolManager public immutable manager;
    IERC20 public immutable asset;
    address public immutable core;
    address public immutable deployer;
    uint24 public immutable fee;
    int24 public immutable tickSpacing;
    uint32 public immutable window;

    IERC20 public token;
    PoolKey internal _key;
    bool public tokenIsZero;
    int24 public tickLower;
    int24 public tickUpper;
    bool public initialized;

    // Time weighted average state. Prices are asset per token, scaled to 1e18.
    uint256 public lastSpot;
    uint64 public lastTs;
    uint256 public cumulative;
    uint256 public cpCumulative;
    uint64 public cpTs;
    uint256 public prevCumulative;
    uint64 public prevTs;

    enum Action {
        Add,
        Swap
    }

    event Initialized(PoolId id, uint160 sqrtPriceX96);
    event LiquidityAdded(uint128 liquidity, uint256 tokenAmount, uint256 assetAmount);
    event Swapped(bool assetToToken, uint256 amountIn, uint256 amountOut, address to);

    error NotCore();
    error NotManager();
    error NotDeployer();
    error AlreadySet();
    error NotInitialized();
    error Slippage();

    constructor(
        IPoolManager manager_,
        IERC20 asset_,
        address core_,
        uint24 fee_,
        int24 tickSpacing_,
        uint32 window_,
        address setter_
    ) {
        manager = manager_;
        asset = asset_;
        core = core_;
        fee = fee_;
        tickSpacing = tickSpacing_;
        window = window_;
        deployer = setter_;
    }

    /// @notice One time: fix the basket token and the pool key.
    function setToken(IERC20 token_) external {
        if (msg.sender != deployer) revert NotDeployer();
        if (address(token) != address(0)) revert AlreadySet();
        token = token_;
        tokenIsZero = address(token_) < address(asset);
        (Currency c0, Currency c1) = tokenIsZero
            ? (Currency.wrap(address(token_)), Currency.wrap(address(asset)))
            : (Currency.wrap(address(asset)), Currency.wrap(address(token_)));
        _key = PoolKey({currency0: c0, currency1: c1, fee: fee, tickSpacing: tickSpacing, hooks: IHooks(address(0))});
        tickLower = TickMath.minUsableTick(tickSpacing);
        tickUpper = TickMath.maxUsableTick(tickSpacing);
    }

    modifier onlyCore() {
        if (msg.sender != core) revert NotCore();
        _;
    }

    function key() external view returns (PoolKey memory) {
        return _key;
    }

    function poolId() public view returns (PoolId) {
        return _key.toId();
    }

    // ================================================================ prices

    /// @notice Spot price right now: asset per token, 1e18. Never used for gates, only for display.
    function spot() public view returns (uint256) {
        if (!initialized) return 0;
        (uint160 sqrtP,,,) = manager.getSlot0(poolId());
        return _priceFromSqrt(sqrtP);
    }

    /// @inheritdoc IReservePool
    function price() external view returns (uint256) {
        if (!initialized) return 0;
        uint256 cumNow = cumulative + lastSpot * (block.timestamp - lastTs);
        if (prevTs == 0 || block.timestamp == prevTs) return lastSpot;
        return (cumNow - prevCumulative) / (block.timestamp - prevTs);
    }

    /// @inheritdoc IReservePool
    function update() public {
        if (!initialized) return;
        _accumulate();
        lastSpot = spot();
    }

    function _accumulate() internal {
        uint64 nowTs = uint64(block.timestamp);
        if (nowTs == lastTs) return;
        cumulative += lastSpot * (nowTs - lastTs);
        lastTs = nowTs;
        if (nowTs - cpTs >= window) {
            prevCumulative = cpCumulative;
            prevTs = cpTs;
            cpCumulative = cumulative;
            cpTs = nowTs;
        }
    }

    function _priceFromSqrt(uint160 sqrtP) internal view returns (uint256 p) {
        // currency1 per currency0 = sqrtP^2 / 2^192. Both sides use 18 decimals.
        uint256 oneZeroInOne = Math.mulDiv(Math.mulDiv(sqrtP, sqrtP, 1 << 96), 1e18, 1 << 96);
        if (tokenIsZero) return oneZeroInOne;
        return oneZeroInOne == 0 ? 0 : Math.mulDiv(1e18, 1e18, oneZeroInOne);
    }

    // ================================================================ reserves

    function liquidity() public view returns (uint128 liq) {
        if (!initialized) return 0;
        (liq,,) = manager.getPositionInfo(poolId(), address(this), tickLower, tickUpper, bytes32(0));
    }

    /// @inheritdoc IReservePool
    function tokenReserve() external view returns (uint256 amount) {
        amount = token.balanceOf(address(this));
        if (!initialized) return amount;
        (uint160 sqrtP,,,) = manager.getSlot0(poolId());
        (uint256 a0, uint256 a1) = LiquidityAmounts.getAmountsForLiquidity(
            sqrtP, TickMath.getSqrtPriceAtTick(tickLower), TickMath.getSqrtPriceAtTick(tickUpper), liquidity()
        );
        amount += tokenIsZero ? a0 : a1;
    }

    // ================================================================ core actions

    /// @inheritdoc IReservePool
    function addLiquidity(uint256 tokenAmount, uint256 assetAmount) external onlyCore {
        (uint256 a0, uint256 a1) = tokenIsZero ? (tokenAmount, assetAmount) : (assetAmount, tokenAmount);
        if (!initialized) {
            uint160 sqrtP = uint160(Math.sqrt(Math.mulDiv(a1, 1 << 192, a0)));
            manager.initialize(_key, sqrtP);
            initialized = true;
            lastSpot = _priceFromSqrt(sqrtP);
            lastTs = uint64(block.timestamp);
            cpTs = uint64(block.timestamp);
            emit Initialized(poolId(), sqrtP);
        } else {
            update();
        }
        (uint160 sqrtNow,,,) = manager.getSlot0(poolId());
        uint128 liq = LiquidityAmounts.getLiquidityForAmounts(
            sqrtNow, TickMath.getSqrtPriceAtTick(tickLower), TickMath.getSqrtPriceAtTick(tickUpper), a0, a1
        );
        if (liq == 0) return;
        manager.unlock(abi.encode(Action.Add, abi.encode(liq)));
        emit LiquidityAdded(liq, tokenAmount, assetAmount);
    }

    /// @inheritdoc IReservePool
    function swap(bool assetToToken, uint256 amountIn, uint256 minOut, address to)
        external
        onlyCore
        returns (uint256 out)
    {
        if (!initialized) revert NotInitialized();
        update();
        bytes memory res = manager.unlock(abi.encode(Action.Swap, abi.encode(assetToToken, amountIn, to)));
        out = abi.decode(res, (uint256));
        if (out < minOut) revert Slippage();
        update();
        emit Swapped(assetToToken, amountIn, out, to);
    }

    // ================================================================ pool manager callback

    function unlockCallback(bytes calldata data) external returns (bytes memory) {
        if (msg.sender != address(manager)) revert NotManager();
        (Action action, bytes memory inner) = abi.decode(data, (Action, bytes));

        if (action == Action.Add) {
            uint128 liq = abi.decode(inner, (uint128));
            (BalanceDelta delta,) = manager.modifyLiquidity(
                _key,
                ModifyLiquidityParams({
                    tickLower: tickLower,
                    tickUpper: tickUpper,
                    liquidityDelta: int256(uint256(liq)),
                    salt: bytes32(0)
                }),
                ""
            );
            _settleOrTake(_key.currency0, delta.amount0(), address(this));
            _settleOrTake(_key.currency1, delta.amount1(), address(this));
            return "";
        }

        (bool assetToToken, uint256 amountIn, address to) = abi.decode(inner, (bool, uint256, address));
        bool zeroForOne = assetToToken ? !tokenIsZero : tokenIsZero;
        BalanceDelta d = manager.swap(
            _key,
            SwapParams({
                zeroForOne: zeroForOne,
                amountSpecified: -int256(amountIn),
                sqrtPriceLimitX96: zeroForOne ? TickMath.MIN_SQRT_PRICE + 1 : TickMath.MAX_SQRT_PRICE - 1
            }),
            ""
        );
        (int128 inDelta, int128 outDelta) = zeroForOne ? (d.amount0(), d.amount1()) : (d.amount1(), d.amount0());
        (Currency cin, Currency cout) = zeroForOne ? (_key.currency0, _key.currency1) : (_key.currency1, _key.currency0);
        cin.settle(manager, address(this), uint256(uint128(-inDelta)), false);
        uint256 out = uint256(uint128(outDelta));
        cout.take(manager, to, out, false);
        return abi.encode(out);
    }

    function _settleOrTake(Currency c, int128 amount, address to) internal {
        if (amount < 0) c.settle(manager, address(this), uint256(uint128(-amount)), false);
        else if (amount > 0) c.take(manager, to, uint256(uint128(amount)), false);
    }
}
