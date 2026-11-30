// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {AmphoraCore} from "./AmphoraCore.sol";
import {StakedAmphora} from "./StakedAmphora.sol";

/// @notice Bond positions as NFTs. A bond holds staked shares that vest in a straight line over its
///         term. Shares keep earning while they wait, so every claim includes the rewards on what vested.
contract AmphoraBond is ERC721, ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Position {
        uint128 shares;
        uint128 claimed;
        uint64 start;
        uint64 end;
    }

    AmphoraCore public immutable core;
    IERC20 public immutable asset;
    StakedAmphora public immutable staked;
    uint256 public nextId = 1;
    mapping(uint256 => Position) public positions;

    event Bonded(uint256 indexed id, address indexed to, uint256 assetIn, uint256 principal, uint256 shares, uint256 term);
    event Claimed(uint256 indexed id, address indexed to, uint256 shares);

    error NotOwner();
    error NothingToClaim();

    constructor(AmphoraCore core_, StakedAmphora staked_, string memory name_, string memory symbol_)
        ERC721(name_, symbol_)
    {
        core = core_;
        staked = staked_;
        asset = core_.asset();
    }

    /// @notice Pay `assetIn` now for discounted tokens that vest over `term` seconds.
    function bond(uint256 assetIn, uint256 term, uint256 minPrincipal, address to)
        external
        nonReentrant
        returns (uint256 id)
    {
        asset.safeTransferFrom(msg.sender, address(core), assetIn);
        (uint256 principal, uint256 shares) = core.issueBond(assetIn, term, minPrincipal);
        id = nextId++;
        positions[id] = Position({
            shares: uint128(shares),
            claimed: 0,
            start: uint64(block.timestamp),
            end: uint64(block.timestamp + term)
        });
        _safeMint(to, id);
        emit Bonded(id, to, assetIn, principal, shares, term);
    }

    /// @notice Shares that have vested and not been claimed yet.
    function claimableShares(uint256 id) public view returns (uint256) {
        Position memory p = positions[id];
        if (p.shares == 0) return 0;
        uint256 elapsed = block.timestamp >= p.end ? p.end - p.start : block.timestamp - p.start;
        uint256 vested = Math.mulDiv(p.shares, elapsed, p.end - p.start);
        return vested - p.claimed;
    }

    /// @notice Claimable value in staked units, including rewards earned on the vested part.
    function claimable(uint256 id) external view returns (uint256) {
        return Math.mulDiv(claimableShares(id), staked.index(), 1e18);
    }

    function claim(uint256 id) external nonReentrant returns (uint256 shares) {
        address owner = ownerOf(id);
        if (msg.sender != owner) revert NotOwner();
        shares = claimableShares(id);
        if (shares == 0) revert NothingToClaim();
        Position storage p = positions[id];
        p.claimed += uint128(shares);
        staked.transferShares(owner, shares);
        emit Claimed(id, owner, shares);
        if (p.claimed == p.shares) {
            delete positions[id];
            _burn(id);
        }
    }
}
