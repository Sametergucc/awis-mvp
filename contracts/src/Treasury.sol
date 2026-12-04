// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface IStrategy {
    function enter(uint256 assets) external returns (uint256);
    function exit(uint256 shares) external returns (uint256);
    function position() external view returns (uint256 shares, uint256 estimatedAssets);
}

contract PoolAdapter is IStrategy {
    using SafeERC20 for IERC20;
    address private immutable vault;
    IERC4626 public immutable pool;
    IERC20 private immutable token;

    constructor(IERC4626 target, IERC20 asset) {
        require(target.asset() == address(asset), "asset mismatch");
        vault = msg.sender;
        pool = target;
        token = asset;
    }

    modifier onlyVault() { require(msg.sender == vault, "vault only"); _; }

    function enter(uint256 assets) external onlyVault returns (uint256) {
        token.forceApprove(address(pool), assets);
        uint256 shares = pool.deposit(assets, address(this));
        token.forceApprove(address(pool), 0);
        return shares;
    }

    function exit(uint256 shares) external onlyVault returns (uint256) {
        return pool.redeem(shares, vault, address(this));
    }

    function position() external view returns (uint256 shares, uint256 estimatedAssets) {
        shares = pool.balanceOf(address(this));
        estimatedAssets = pool.convertToAssets(shares);
    }
}

contract Treasury is ReentrancyGuard {
    using SafeERC20 for IERC20;
    address public immutable owner;
    address public immutable guardian;
    IERC20 public immutable asset;
    IStrategy public immutable strategy;
    bool public paused;
    mapping(bytes32 => uint8) public quoteState; // 0 unused, 1 approved, 2 executed

    function quoteKey(bytes32 recordId, address token, address pool, uint256 amount, uint256 minShares, uint256 expiry)
        public view returns (bytes32)
    {
        require(token == address(asset) && pool == address(PoolAdapter(address(strategy)).pool()), "wrong route");
        return keccak256(abi.encode(block.chainid, address(this), recordId, amount, minShares, expiry));
    }

    function approveQuote(bytes32 recordId, address token, address pool, uint256 amount, uint256 minShares, uint256 expiry) external onlyOwner {
        bytes32 key = quoteKey(recordId, token, pool, amount, minShares, expiry);
        require(block.timestamp < expiry && quoteState[key] == 0, "invalid approval");
        quoteState[key] = 1;
    }

    function executeQuote(bytes32 recordId, address token, address pool, uint256 amount, uint256 minShares, uint256 expiry) external onlyOwner nonReentrant {
        bytes32 key = quoteKey(recordId, token, pool, amount, minShares, expiry);
        require(block.timestamp < expiry && quoteState[key] == 1, "invalid quote");
        quoteState[key] = 2;
        _allocate(amount, minShares);
    }

    constructor(address treasury, address pauseGuardian, IERC20 token, IERC4626 pool) {
        require(treasury != address(0), "zero treasury");
        owner = treasury;
        guardian = pauseGuardian;
        asset = token;
        strategy = new PoolAdapter(pool, token);
    }

    modifier onlyOwner() { require(msg.sender == owner, "treasury only"); _; }

    function setPaused(bool value) external {
        require(msg.sender == owner || (value && msg.sender == guardian), "pause authority");
        paused = value;
    }

    function fund(uint256 amount, uint256 reserve) external onlyOwner nonReentrant {
        require(amount > 0, "zero amount");
        asset.safeTransferFrom(owner, address(this), amount);
        require(asset.balanceOf(owner) >= reserve, "reserve");
    }

    function allocate(uint256 amount, uint256 minShares) external onlyOwner nonReentrant {
        _allocate(amount, minShares);
    }

    function _allocate(uint256 amount, uint256 minShares) private {
        require(!paused && amount > 0 && minShares > 0, "allocation unavailable");
        asset.safeTransfer(address(strategy), amount);
        require(strategy.enter(amount) >= minShares, "minimum shares");
    }

    function recall(uint256 shares, uint256 minAssets) external onlyOwner nonReentrant {
        require(shares > 0 && minAssets > 0, "empty recall");
        require(strategy.exit(shares) >= minAssets, "minimum assets");
    }

    function withdraw(uint256 amount) external onlyOwner nonReentrant {
        require(amount > 0, "zero amount");
        asset.safeTransfer(owner, amount);
    }

    function balances() external view returns (uint256 idle, uint256 shares, uint256 estimatedAssets) {
        idle = asset.balanceOf(address(this));
        (shares, estimatedAssets) = strategy.position();
    }
}

