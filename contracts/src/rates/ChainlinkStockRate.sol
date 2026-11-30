// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {IRateProvider} from "../interfaces/IRateProvider.sol";

interface AggregatorV3Like {
    function decimals() external view returns (uint8);
    function latestRoundData()
        external
        view
        returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound);
}

/// @dev Robinhood Chain stock tokens implement ERC-8056. Only the advisory pause flag is read here:
///      the Chainlink price already includes the corporate action multiplier.
interface IScaledStockToken {
    function oraclePaused() external view returns (bool);
}

/// @title ChainlinkStockRate
/// @notice Prices a Robinhood Chain stock token in WETH from two Chainlink feeds: TOKEN / USD and ETH / USD.
///         The price is live only while both feeds are inside their age limits, the token does not flag its
///         oracle as paused, and (when a feed is given) the sequencer has been up past the grace period.
///         Every setting is fixed at deploy.
contract ChainlinkStockRate is IRateProvider {
    uint256 public constant SEQUENCER_GRACE = 1 hours;

    address public immutable token;
    AggregatorV3Like public immutable stockFeed;
    AggregatorV3Like public immutable ethFeed;
    AggregatorV3Like public immutable sequencerFeed; // zero when the chain has none
    uint32 public immutable stockMaxAge;
    uint32 public immutable ethMaxAge;

    uint256 internal immutable _num;
    uint256 internal immutable _den;

    error BadSetup();

    constructor(
        address token_,
        AggregatorV3Like stockFeed_,
        AggregatorV3Like ethFeed_,
        AggregatorV3Like sequencerFeed_,
        uint32 stockMaxAge_,
        uint32 ethMaxAge_
    ) {
        if (token_ == address(0) || stockMaxAge_ == 0 || ethMaxAge_ == 0) {
            revert BadSetup();
        }
        // Stock tokens and WETH both use 18 decimals, so a feed ratio is already a unit ratio.
        if (IERC20Metadata(token_).decimals() != 18) revert BadSetup();
        IScaledStockToken(token_).oraclePaused(); // must answer
        uint8 sd = stockFeed_.decimals();
        uint8 ed = ethFeed_.decimals();
        if (sd > 30 || ed > 30) revert BadSetup();
        token = token_;
        stockFeed = stockFeed_;
        ethFeed = ethFeed_;
        sequencerFeed = sequencerFeed_;
        stockMaxAge = stockMaxAge_;
        ethMaxAge = ethMaxAge_;
        // assetPerUnit = (stock / 10^sd) / (eth / 10^ed) * 1e18
        _num = 1e18 * 10 ** ed;
        _den = 10 ** sd;
    }

    function rate() external view returns (uint256 assetPerUnit, bool live) {
        (, int256 s,, uint256 sAt,) = stockFeed.latestRoundData();
        (, int256 e,, uint256 eAt,) = ethFeed.latestRoundData();
        if (s <= 0 || e <= 0) return (0, false);
        assetPerUnit = Math.mulDiv(uint256(s), _num, uint256(e) * _den);
        live = _fresh(sAt, stockMaxAge) && _fresh(eAt, ethMaxAge) && !_paused() && _sequencerUp();
    }

    function _fresh(uint256 updatedAt, uint256 maxAge) internal view returns (bool) {
        return updatedAt != 0 && updatedAt + maxAge >= block.timestamp;
    }

    /// @dev A token that stops answering counts as paused.
    function _paused() internal view returns (bool) {
        try IScaledStockToken(token).oraclePaused() returns (bool p) {
            return p;
        } catch {
            return true;
        }
    }

    function _sequencerUp() internal view returns (bool) {
        if (address(sequencerFeed) == address(0)) return true;
        (, int256 status, uint256 startedAt,,) = sequencerFeed.latestRoundData();
        return status == 0 && startedAt != 0 && block.timestamp - startedAt > SEQUENCER_GRACE;
    }
}
