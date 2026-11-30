// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {AmphoraToken} from "./AmphoraToken.sol";
import {StakedAmphora} from "./StakedAmphora.sol";
import {IReservePool} from "./interfaces/IReservePool.sol";
import {IRateProvider} from "./interfaces/IRateProvider.sol";

/// @title AmphoraCore
/// @notice One basket. Holds the treasury (cash, vault legs and priced legs such as stock tokens), opens the
///         mint and burn gates against backing, runs eight hour expansion into staking, and issues bonds.
///         Rules are fixed at deploy.
/// @dev Priced legs are valued by their rate provider. While any priced leg the treasury holds has no live
///      price (feed stale, oracle paused around a corporate action, sequencer down), backing is not trusted:
///      mint and redeem route through the pool, bonds wait, and expansion skips the epoch.
contract AmphoraCore is ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 internal constant BPS = 10_000;
    uint256 public constant EPOCH = 8 hours;
    /// @notice A priced leg rebalances only once it is this far off its weight, matching the 0.5% deviation
    ///         that moves a Chainlink feed. Keeps oracle noise and dust from paying out fill bonuses.
    uint256 public constant REBALANCE_BAND_BPS = 50;

    struct Leg {
        address token; // an ERC4626 vault over the asset, or a token priced by `rate`
        IRateProvider rate; // zero for vault legs
        uint16 weightBps;
    }

    struct Config {
        uint16 mintPremiumBps; // primary mint opens when price > backing * (1 + premium)
        uint16 burnDiscountBps; // primary burn opens when price < backing * (1 - discount)
        uint16 expansionBps; // share of supply minted per eight hour epoch
        uint16 creatorBps; // share of each expansion to the creator, staked
        uint16 feeBps; // share of each expansion to the fee recipient, staked
        uint16 bondLiquidityBps; // share of a bond payment paired into protocol owned liquidity
        uint16 maxBondDiscountBps; // discount at the longest term
        uint16 fillBonusBps; // paid to whoever moves a priced leg toward its weight
        uint32 maxBondTerm; // seconds
        uint32 minBondTerm; // seconds
        uint256 initialPrice; // asset per token (1e18) used by the first bond
    }

    IERC20 public immutable asset;
    address public immutable deployer;

    AmphoraToken public token;
    StakedAmphora public staked;
    IReservePool public pool;
    address public bond;

    Config public config;
    Leg[] internal _legs;

    address public creator;
    address public feeRecipient;
    bool public active;
    uint64 public lastEpoch;

    event Wired(address token, address staked, address pool, address bond);
    event Minted(address indexed to, uint256 assetIn, uint256 tokenOut, bool primary);
    event Redeemed(address indexed to, uint256 tokenIn, uint256 assetOut, bool primary);
    event PaidInKind(address indexed to, address indexed legToken, uint256 units, uint256 value);
    event Filled(uint256 indexed leg, address indexed by, uint256 units, uint256 assetOut);
    event Drained(uint256 indexed leg, address indexed by, uint256 units, uint256 assetIn);
    event Expanded(uint256 epochs, uint256 amount, uint256 toStakers, uint256 toCreator, uint256 toFee);
    event BondIssued(
        uint256 assetIn, uint256 principal, uint256 bondPrice, uint256 liquidityAsset, uint256 liquidityToken
    );
    event Activated(uint256 initialPrice);
    event CreatorMoved(address to);
    event FeeRecipientMoved(address to);

    error NotDeployer();
    error AlreadyWired();
    error NotActive();
    error NotBond();
    error NotCreator();
    error NotFeeRecipient();
    error BadConfig();
    error Slippage();
    error ZeroAmount();
    error BadTerm();
    error BondBelowBacking();
    error PricesClosed();
    error NotPriced();
    error AtWeight();

    constructor(
        IERC20 asset_,
        Leg[] memory legs_,
        Config memory config_,
        address creator_,
        address feeRecipient_,
        address wirer_
    ) {
        uint256 w;
        for (uint256 i; i < legs_.length; ++i) {
            Leg memory l = legs_[i];
            if (l.weightBps == 0 || l.token == address(asset_)) revert BadConfig();
            if (address(l.rate) == address(0)) {
                if (IERC4626(l.token).asset() != address(asset_)) revert BadConfig();
            } else if (l.rate.token() != l.token) {
                revert BadConfig();
            }
            for (uint256 j; j < i; ++j) {
                if (legs_[j].token == l.token) revert BadConfig();
            }
            w += l.weightBps;
            _legs.push(l);
        }
        if (w > BPS) revert BadConfig();
        if (config_.creatorBps + config_.feeBps > BPS) revert BadConfig();
        if (
            config_.burnDiscountBps >= BPS || config_.bondLiquidityBps > BPS || config_.maxBondDiscountBps >= BPS
                || config_.fillBonusBps >= BPS
        ) {
            revert BadConfig();
        }
        if (config_.minBondTerm == 0 || config_.minBondTerm > config_.maxBondTerm || config_.initialPrice == 0) {
            revert BadConfig();
        }
        asset = asset_;
        config = config_;
        creator = creator_;
        feeRecipient = feeRecipient_;
        deployer = wirer_;
    }

    /// @notice One time wiring. Token and staking take this core as their fixed minter.
    function wire(AmphoraToken token_, StakedAmphora staked_, IReservePool pool_, address bond_) external {
        if (msg.sender != deployer) revert NotDeployer();
        if (address(token) != address(0)) revert AlreadyWired();
        if (token_.core() != address(this) || staked_.core() != address(this)) revert BadConfig();
        token = token_;
        staked = staked_;
        pool = pool_;
        bond = bond_;
        emit Wired(address(token_), address(staked_), address(pool_), bond_);
    }

    // ================================================================ views

    function legs() external view returns (Leg[] memory) {
        return _legs;
    }

    /// @notice Value of one leg's holding in the asset. `live` is false only for a priced leg the treasury
    ///         holds while its price is not live.
    function legValue(uint256 i) public view returns (uint256 value, bool live) {
        Leg memory l = _legs[i];
        uint256 bal = IERC20(l.token).balanceOf(address(this));
        if (address(l.rate) == address(0)) return (IERC4626(l.token).convertToAssets(bal), true);
        (uint256 r, bool ok) = l.rate.rate();
        return (Math.mulDiv(bal, r, 1e18), ok || bal == 0);
    }

    /// @notice Everything the treasury holds, valued in the asset, and whether every price behind it is live.
    function valuation() public view returns (uint256 v, bool live) {
        v = asset.balanceOf(address(this));
        live = true;
        for (uint256 i; i < _legs.length; ++i) {
            (uint256 lv, bool ok) = legValue(i);
            v += lv;
            if (!ok) live = false;
        }
    }

    function treasuryValue() public view returns (uint256 v) {
        (v,) = valuation();
    }

    /// @notice False while a priced leg the treasury holds has no live price. Primary mint, primary
    ///         redeem, bonds and expansion wait for it.
    function pricesLive() public view returns (bool live) {
        (, live) = valuation();
    }

    /// @notice Tokens held by people, staking and bonds. Excludes the protocol owned liquidity side.
    function circulating() public view returns (uint256) {
        uint256 supply = token.totalSupply();
        uint256 owned = pool.tokenReserve();
        return supply > owned ? supply - owned : 0;
    }

    /// @notice Asset backing one circulating token, scaled to 1e18.
    function backing() public view returns (uint256 back) {
        (back,) = _backing();
    }

    function mintGateOpen(uint256 price, uint256 back) public view returns (bool) {
        return price * BPS > back * (BPS + config.mintPremiumBps);
    }

    function burnGateOpen(uint256 price, uint256 back) public view returns (bool) {
        return price * BPS < back * (BPS - config.burnDiscountBps);
    }

    function bondDiscountBps(uint256 term) public view returns (uint256) {
        return Math.mulDiv(config.maxBondDiscountBps, term, config.maxBondTerm);
    }

    function _backing() internal view returns (uint256 back, bool live) {
        uint256 v;
        (v, live) = valuation();
        uint256 c = circulating();
        back = c == 0 ? 0 : Math.mulDiv(v, 1e18, c);
    }

    // ================================================================ mint and redeem

    /// @notice Buy basket tokens. Above the mint gate new tokens are issued at the market price and the
    ///         asset joins the treasury. Otherwise, or while prices are not live, the order swaps through the pool.
    function mint(uint256 assetIn, uint256 minOut, address to) external nonReentrant returns (uint256 out) {
        if (!active) revert NotActive();
        if (assetIn == 0) revert ZeroAmount();
        pool.update();
        _expand();
        uint256 p = pool.price();
        (uint256 back, bool live) = _backing();
        bool primary = live && mintGateOpen(p, back);
        if (primary) {
            asset.safeTransferFrom(msg.sender, address(this), assetIn);
            out = Math.mulDiv(assetIn, 1e18, p);
            _deposit(assetIn);
            token.mint(to, out);
        } else {
            asset.safeTransferFrom(msg.sender, address(pool), assetIn);
            out = pool.swap(true, assetIn, minOut, to);
        }
        if (out < minOut) revert Slippage();
        emit Minted(to, assetIn, out, primary);
    }

    /// @notice Sell basket tokens. Below the burn gate they burn against the treasury at backing and the
    ///         holder receives a proportional slice of it: cash, vault withdrawals, and priced leg tokens in
    ///         kind. `out` and `minOut` are the asset value of that slice. Otherwise, or while prices are
    ///         not live, the order swaps through the pool.
    function redeem(uint256 tokenIn, uint256 minOut, address to) external nonReentrant returns (uint256 out) {
        if (!active) revert NotActive();
        if (tokenIn == 0) revert ZeroAmount();
        pool.update();
        _expand();
        uint256 p = pool.price();
        (uint256 back, bool live) = _backing();
        bool primary = live && burnGateOpen(p, back);
        if (primary) {
            out = Math.mulDiv(tokenIn, back, 1e18);
            IERC20(address(token)).safeTransferFrom(msg.sender, address(this), tokenIn);
            token.burn(tokenIn);
            out = _withdraw(out, to);
        } else {
            IERC20(address(token)).safeTransferFrom(msg.sender, address(pool), tokenIn);
            out = pool.swap(false, tokenIn, minOut, to);
        }
        if (out < minOut) revert Slippage();
        emit Redeemed(to, tokenIn, out, primary);
    }

    // ================================================================ rebalancing priced legs

    /// @notice Sell a priced leg's token to the treasury while that leg sits more than the band below its
    ///         weight. Paid from
    ///         cash at the live rate plus the fill bonus. The amount is trimmed to what reaches the weight
    ///         and to the cash on hand; `used` is what was actually taken.
    function fill(uint256 i, uint256 units, uint256 minAssetOut, address to)
        external
        nonReentrant
        returns (uint256 used, uint256 assetOut)
    {
        (Leg memory l, uint256 r, uint256 held, uint256 target) = _pricedLeg(i);
        if (held * BPS >= target * (BPS - REBALANCE_BAND_BPS)) revert AtWeight();
        used = Math.min(units, Math.mulDiv(target - held, 1e18, r));
        uint256 bonus = BPS + config.fillBonusBps;
        uint256 cashUnits = Math.mulDiv(Math.mulDiv(asset.balanceOf(address(this)), BPS, bonus), 1e18, r);
        if (used > cashUnits) used = cashUnits;
        assetOut = Math.mulDiv(Math.mulDiv(used, r, 1e18), bonus, BPS);
        if (used == 0 || assetOut == 0) revert ZeroAmount();
        if (assetOut < minAssetOut) revert Slippage();
        IERC20(l.token).safeTransferFrom(msg.sender, address(this), used);
        asset.safeTransfer(to, assetOut);
        emit Filled(i, msg.sender, used, assetOut);
    }

    /// @notice Buy a priced leg's token from the treasury while that leg sits more than the band above its
    ///         weight, at the live
    ///         rate less the fill bonus. Trimmed to what brings the leg back to its weight; `assetIn` is what
    ///         was actually charged.
    function drain(uint256 i, uint256 maxAssetIn, uint256 minUnitsOut, address to)
        external
        nonReentrant
        returns (uint256 assetIn, uint256 unitsOut)
    {
        (Leg memory l, uint256 r, uint256 held, uint256 target) = _pricedLeg(i);
        if (held * BPS <= target * (BPS + REBALANCE_BAND_BPS)) revert AtWeight();
        uint256 discount = BPS - config.fillBonusBps;
        uint256 value = Math.min(Math.mulDiv(maxAssetIn, BPS, discount), held - target);
        unitsOut = Math.mulDiv(value, 1e18, r);
        assetIn = Math.mulDiv(Math.mulDiv(unitsOut, r, 1e18, Math.Rounding.Ceil), discount, BPS, Math.Rounding.Ceil);
        if (unitsOut == 0 || assetIn == 0) revert ZeroAmount();
        if (unitsOut < minUnitsOut || assetIn > maxAssetIn) revert Slippage();
        asset.safeTransferFrom(msg.sender, address(this), assetIn);
        IERC20(l.token).safeTransfer(to, unitsOut);
        emit Drained(i, msg.sender, unitsOut, assetIn);
    }

    /// @dev A priced leg with every treasury price live: its rate, current value and target value.
    function _pricedLeg(uint256 i) internal view returns (Leg memory l, uint256 r, uint256 held, uint256 target) {
        l = _legs[i];
        if (address(l.rate) == address(0)) revert NotPriced();
        (uint256 total, bool live) = valuation();
        bool ok;
        (r, ok) = l.rate.rate();
        if (!live || !ok || r == 0) revert PricesClosed();
        held = Math.mulDiv(IERC20(l.token).balanceOf(address(this)), r, 1e18);
        target = Math.mulDiv(total, l.weightBps, BPS);
    }

    // ================================================================ expansion

    /// @notice Settle every completed eight hour epoch. Anyone can call it.
    function expand() external nonReentrant {
        if (active) pool.update();
        _expand();
    }

    function _expand() internal {
        if (!active) return;
        uint256 epochs = (block.timestamp - lastEpoch) / EPOCH;
        if (epochs == 0) return;
        lastEpoch += uint64(epochs * EPOCH);
        // Expansion only runs while the market prices the token above a backing whose prices are live.
        (uint256 back, bool live) = _backing();
        if (!live || pool.price() <= back) return;

        uint256 amount = Math.mulDiv(token.totalSupply(), uint256(config.expansionBps) * epochs, BPS);
        if (amount == 0) return;
        uint256 toCreator = Math.mulDiv(amount, config.creatorBps, BPS);
        uint256 toFee = Math.mulDiv(amount, config.feeBps, BPS);
        uint256 toStakers = staked.totalShares() == 0 ? 0 : amount - toCreator - toFee;

        if (toStakers != 0) {
            token.mint(address(staked), toStakers);
            staked.notifyReward(toStakers);
        }
        uint256 roles = toCreator + toFee;
        if (roles != 0) {
            token.mint(address(this), roles);
            IERC20(address(token)).forceApprove(address(staked), roles);
            if (toCreator != 0) staked.stakeFor(creator, toCreator);
            if (toFee != 0) staked.stakeFor(feeRecipient, toFee);
        }
        emit Expanded(epochs, toStakers + roles, toStakers, toCreator, toFee);
    }

    // ================================================================ bonds

    /// @notice Called by the bond contract after it moved `assetIn` here. Mints the purchased principal,
    ///         stakes it for the bond contract and returns the staked shares it now holds.
    function issueBond(uint256 assetIn, uint256 term, uint256 minPrincipal)
        external
        nonReentrant
        returns (uint256 principal, uint256 shares)
    {
        if (msg.sender != bond) revert NotBond();
        if (assetIn == 0) revert ZeroAmount();
        if (term < config.minBondTerm || term > config.maxBondTerm) revert BadTerm();

        uint256 p;
        if (active) {
            pool.update();
            _expand();
            p = pool.price();
        } else {
            p = config.initialPrice;
        }
        uint256 bondPrice = Math.mulDiv(p, BPS - bondDiscountBps(term), BPS);
        if (active) {
            (uint256 back, bool live) = _backing();
            if (!live) revert PricesClosed();
            if (bondPrice < back) revert BondBelowBacking();
        }
        principal = Math.mulDiv(assetIn, 1e18, bondPrice);
        if (principal < minPrincipal) revert Slippage();

        // Pair part of the payment with freshly minted tokens as protocol owned liquidity.
        uint256 liqAsset = Math.mulDiv(assetIn, config.bondLiquidityBps, BPS);
        uint256 liqToken = Math.mulDiv(liqAsset, 1e18, p);
        if (liqAsset != 0) {
            asset.safeTransfer(address(pool), liqAsset);
            token.mint(address(pool), liqToken);
            pool.addLiquidity(liqToken, liqAsset);
        }
        _deposit(assetIn - liqAsset);

        if (!active) {
            active = true;
            lastEpoch = uint64(block.timestamp);
            emit Activated(p);
        }

        token.mint(address(this), principal);
        IERC20(address(token)).forceApprove(address(staked), principal);
        shares = staked.stakeFor(bond, principal);
        emit BondIssued(assetIn, principal, bondPrice, liqAsset, liqToken);
    }

    // ================================================================ roles

    function moveCreator(address to) external {
        if (msg.sender != creator) revert NotCreator();
        creator = to;
        emit CreatorMoved(to);
    }

    function moveFeeRecipient(address to) external {
        if (msg.sender != feeRecipient) revert NotFeeRecipient();
        feeRecipient = to;
        emit FeeRecipientMoved(to);
    }

    // ================================================================ treasury internals

    /// @dev Spread `amount` of asset across the vault legs by weight. Priced legs fill through `fill`, so
    ///      their share and the unweighted remainder stay as cash.
    function _deposit(uint256 amount) internal {
        for (uint256 i; i < _legs.length; ++i) {
            Leg memory l = _legs[i];
            if (address(l.rate) != address(0)) continue;
            uint256 part = Math.mulDiv(amount, l.weightBps, BPS);
            if (part == 0) continue;
            asset.forceApprove(l.token, part);
            IERC4626(l.token).deposit(part, address(this));
        }
    }

    /// @dev Pay `amount` of asset value to `to` as a proportional slice of the treasury: vault legs are
    ///      withdrawn, priced legs are sent in kind, the rest comes from cash. Returns the value paid.
    function _withdraw(uint256 amount, address to) internal returns (uint256 paid) {
        uint256 total = treasuryValue();
        if (total == 0) return 0;
        for (uint256 i; i < _legs.length; ++i) {
            Leg memory l = _legs[i];
            (uint256 lv,) = legValue(i);
            uint256 take = Math.mulDiv(amount, lv, total);
            if (take == 0) continue;
            if (address(l.rate) == address(0)) {
                uint256 maxTake = IERC4626(l.token).maxWithdraw(address(this));
                if (take > maxTake) take = maxTake;
                if (take == 0) continue;
                IERC4626(l.token).withdraw(take, to, address(this));
                paid += take;
            } else {
                (uint256 r,) = l.rate.rate();
                uint256 units = Math.mulDiv(take, 1e18, r);
                uint256 bal = IERC20(l.token).balanceOf(address(this));
                if (units > bal) units = bal;
                if (units == 0) continue;
                uint256 value = Math.mulDiv(units, r, 1e18);
                IERC20(l.token).safeTransfer(to, units);
                paid += value;
                emit PaidInKind(to, l.token, units, value);
            }
        }
        uint256 rest = amount > paid ? amount - paid : 0;
        uint256 cash = asset.balanceOf(address(this));
        if (rest > cash) rest = cash;
        if (rest != 0) asset.safeTransfer(to, rest);
        paid += rest;
    }
}
