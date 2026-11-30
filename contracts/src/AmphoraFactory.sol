// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {AmphoraCore} from "./AmphoraCore.sol";
import {AmphoraToken} from "./AmphoraToken.sol";
import {StakedAmphora} from "./StakedAmphora.sol";
import {AmphoraBond} from "./AmphoraBond.sol";
import {V4ReservePool} from "./V4ReservePool.sol";
import {AmphoraRegistry} from "./AmphoraRegistry.sol";
import {CoreDeployer, TokenDeployer, PoolDeployer, BondDeployer} from "./factory/Deployers.sol";

/// @title AmphoraFactory
/// @notice Anyone can lay out a basket. The factory deploys its five parts, wires them once, and keeps
///         the public registry the app reads. The caller becomes the creator. No owner, no upgrades.
///         Every leg must be on the leg list (`legList`) when the basket is created.
contract AmphoraFactory {
    struct Basket {
        AmphoraCore core;
        AmphoraToken token;
        StakedAmphora staked;
        V4ReservePool pool;
        AmphoraBond bond;
        address creator;
        uint64 createdAt;
    }

    uint24 public constant POOL_FEE = 3000;
    int24 public constant TICK_SPACING = 60;
    uint32 public constant TWAP_WINDOW = 30 minutes;
    uint256 public constant MAX_LEGS = 7;
    uint16 public constant MAX_EXPANSION_BPS = 100; // 1% of supply per eight hours at most
    uint16 public constant MAX_CREATOR_BPS = 2000;
    uint16 public constant MAX_FILL_BONUS_BPS = 100; // 1% at most to whoever rebalances a priced leg

    IPoolManager public immutable manager;
    IERC20 public immutable asset;
    address public immutable feeRecipient;
    uint16 public immutable protocolFeeBps;
    AmphoraRegistry public immutable legList;

    CoreDeployer public immutable coreDeployer;
    TokenDeployer public immutable tokenDeployer;
    PoolDeployer public immutable poolDeployer;
    BondDeployer public immutable bondDeployer;

    Basket[] internal _baskets;
    mapping(address core => uint256) public idPlusOneOf;
    mapping(bytes32 symbolHash => bool) public symbolTaken;

    /// @dev The other parts of a basket are read from `basket(id)`.
    event BasketCreated(
        uint256 indexed id, address indexed creator, address indexed core, address token, string symbol
    );

    error TooManyLegs();
    error BadSymbol();
    error SymbolTaken();
    error ExpansionTooHigh();
    error CreatorShareTooHigh();
    error FillBonusTooHigh();
    error LegNotListed(uint256 index);

    constructor(
        IPoolManager manager_,
        IERC20 asset_,
        address feeRecipient_,
        uint16 protocolFeeBps_,
        AmphoraRegistry legList_,
        CoreDeployer coreDeployer_,
        TokenDeployer tokenDeployer_,
        PoolDeployer poolDeployer_,
        BondDeployer bondDeployer_
    ) {
        manager = manager_;
        asset = asset_;
        feeRecipient = feeRecipient_;
        protocolFeeBps = protocolFeeBps_;
        legList = legList_;
        coreDeployer = coreDeployer_;
        tokenDeployer = tokenDeployer_;
        poolDeployer = poolDeployer_;
        bondDeployer = bondDeployer_;
    }

    /// @notice Deploy a basket. It stays inactive until its first bond.
    function createBasket(
        string calldata name,
        string calldata symbol,
        AmphoraCore.Leg[] calldata legs,
        AmphoraCore.Config memory config
    ) external returns (uint256 id, Basket memory b) {
        if (legs.length > MAX_LEGS) revert TooManyLegs();
        uint256 len = bytes(symbol).length;
        if (len < 2 || len > 11 || bytes(name).length == 0) revert BadSymbol();
        bytes32 h = keccak256(bytes(symbol));
        if (symbolTaken[h]) revert SymbolTaken();
        if (config.expansionBps > MAX_EXPANSION_BPS) revert ExpansionTooHigh();
        if (config.creatorBps > MAX_CREATOR_BPS) revert CreatorShareTooHigh();
        if (config.fillBonusBps > MAX_FILL_BONUS_BPS) revert FillBonusTooHigh();
        for (uint256 i; i < legs.length; ++i) {
            if (!legList.allowed(legs[i].token, address(legs[i].rate))) revert LegNotListed(i);
        }
        symbolTaken[h] = true;
        config.feeBps = protocolFeeBps;

        b.creator = msg.sender;
        b.createdAt = uint64(block.timestamp);
        b.core = coreDeployer.deploy(asset, legs, config, msg.sender, feeRecipient, address(this));
        (b.token, b.staked) = tokenDeployer.deploy(name, symbol, address(b.core));
        b.pool =
            poolDeployer.deploy(manager, asset, address(b.core), POOL_FEE, TICK_SPACING, TWAP_WINDOW, address(this));
        b.pool.setToken(IERC20(address(b.token)));
        b.bond = bondDeployer.deploy(b.core, b.staked, name, symbol);
        b.core.wire(b.token, b.staked, b.pool, address(b.bond));

        id = _baskets.length;
        _baskets.push(b);
        idPlusOneOf[address(b.core)] = id + 1;
        emit BasketCreated(id, msg.sender, address(b.core), address(b.token), symbol);
    }

    // ================================================================ registry

    function basketsCount() external view returns (uint256) {
        return _baskets.length;
    }

    function basket(uint256 id) external view returns (Basket memory) {
        return _baskets[id];
    }

    /// @notice A page of the registry, newest last.
    function baskets(uint256 offset, uint256 limit) external view returns (Basket[] memory page) {
        uint256 n = _baskets.length;
        if (offset >= n) return page;
        uint256 end = offset + limit > n ? n : offset + limit;
        page = new Basket[](end - offset);
        for (uint256 i = offset; i < end; ++i) {
            page[i - offset] = _baskets[i];
        }
    }

    function isBasket(address core) external view returns (bool) {
        return idPlusOneOf[core] != 0;
    }
}
