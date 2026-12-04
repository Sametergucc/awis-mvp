// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";

// Single-hop ERC20 send-and-call and Teleporter wire tuples.
interface IRouteBridge {
    struct Send { bytes32 chain; address remote; address recipient; bytes payload; uint256 gasLimit;
        uint256 callbackGas; address multiHopFallback; address fallbackRecipient; address feeToken;
        uint256 fee; uint256 secondaryFee; }
    function sendAndCall(Send calldata request, uint256 amount) external;
}
interface IRouteMessenger {
    struct Fee { address token; uint256 amount; }
    struct Message { bytes32 chain; address recipient; Fee fee; uint256 gasLimit; address[] relayers; bytes data; }
    function sendCrossChainMessage(Message calldata request) external returns (bytes32);
}

contract AsyncRoute {
    using SafeERC20 for IERC20;
    enum Phase { Available, Outbound, Delivered, Invested, Returning, Returned }
    struct Position { Phase phase; uint256 assets; uint256 shares; uint256 expected; uint256 minShares; }
    struct Config {
        IERC20 token; IERC4626 pool; address owner; address messenger; address bridge;
        bytes32 otherChain; address otherBridge; address fallbackRecipient;
    }
    Config public config;
    address public peer;
    uint256 public nonce;
    mapping(bytes32 => bool) public usedQuote;
    struct Policy { address operator; uint256 limit; uint256 minNet; uint256 expiry; uint256 reserve; }
    Policy public policy;
    uint256 public revision;
    uint256 public outstanding;
    address public confirmedPool;
    mapping(bytes32 => uint256) public principal;
    mapping(bytes32 => bool) public confirmationSent;
    mapping(bytes32 => bool) public investedOnce;
    event PolicyChanged(uint256 indexed revision,address operator,uint256 limit,uint256 minNet,uint256 expiry,uint256 reserve);
    event Automated(bytes32 indexed id,bytes32 indexed quote,uint256 indexed revision,uint256 reportedNet);

    // An authenticated acknowledgement binds the fixed peer to its actual pool.
    function confirmInvestment(bytes32 id) external {
        require(investedOnce[id] && !confirmationSent[id]);
        confirmationSent[id] = true;
        IRouteMessenger(config.messenger).sendCrossChainMessage(
            IRouteMessenger.Message(config.otherChain,peer,IRouteMessenger.Fee(address(0),0),
            350000,new address[](0),abi.encode(id,address(config.pool))));
    }

    function setPolicy(Policy calldata next) external ownerOnly {
        require(confirmedPool != address(0) && next.operator != address(0) && next.limit > 0 && next.expiry > block.timestamp);
        policy = next;
        emit PolicyChanged(++revision,next.operator,next.limit,next.minNet,next.expiry,next.reserve);
    }

    function revokePolicy() external ownerOnly {
        delete policy;
        emit PolicyChanged(++revision,address(0),0,0,0,0);
    }

    function automate(uint256 version,bytes32 quote,uint256 expiry,uint256 observed,uint256 amount,
        uint256 minShares,uint256 reportedNet) external returns(bytes32 id) {
        Policy memory p = policy;
        require(msg.sender == p.operator && version == revision,"policy");
        require(block.timestamp < p.expiry && block.timestamp < expiry && observed <= block.timestamp
            && block.timestamp-observed <= 300,"stale");
        require(!usedQuote[quote] && reportedNet >= p.minNet && reportedNet > 0,"quote");
        require(outstanding + amount <= p.limit,"principal limit");
        usedQuote[quote] = true;
        id = _start(amount,p.reserve,minShares);
        emit Automated(id,quote,version,reportedNet);
    }
    event Withdrawn(bytes32 indexed id,uint256 amount);
    mapping(bytes32 => Position) public positions;
    event Transition(bytes32 indexed id, Phase phase, uint256 amount);
    event Command(bytes32 indexed id, bytes32 messageId);

    constructor(Config memory settings) {
        require(settings.owner != address(0) && settings.fallbackRecipient != address(0));
        if (address(settings.pool) != address(0)) require(settings.pool.asset() == address(settings.token));
        config = settings;
    }
    modifier ownerOnly() { require(msg.sender == config.owner, "owner"); _; }
    function bind(address other) external ownerOnly {
        require(peer == address(0) && other != address(0));
        peer = other;
    }

    // Funds only the exact approved position; reserve is checked after pulling.
    function start(uint256 amount, uint256 reserve, uint256 minShares) external ownerOnly returns(bytes32 id) {
        return _start(amount,reserve,minShares);
    }

    function startQuoted(bytes32 quote,uint256 expiry,uint256 amount,uint256 reserve,uint256 minShares) external ownerOnly returns(bytes32) {
        require(!usedQuote[quote] && block.timestamp < expiry,"expired or used");
        usedQuote[quote] = true;
        return _start(amount,reserve,minShares);
    }

    function _start(uint256 amount, uint256 reserve, uint256 minShares) private returns(bytes32 id) {
        require(address(config.pool) == address(0) && peer != address(0) && amount > 0 && minShares > 0);
        id = keccak256(abi.encode(block.chainid, address(this), ++nonce));
        if (policy.operator != address(0) && block.timestamp < policy.expiry)
            require(outstanding + amount <= policy.limit,"principal limit");
        outstanding += amount;
        principal[id] = amount;
        config.token.safeTransferFrom(config.owner,address(this),amount);
        require(config.token.balanceOf(config.owner) >= reserve);
        positions[id].phase = Phase.Outbound;
        emit Transition(id,Phase.Available,amount);
        emit Transition(id,Phase.Outbound,amount);
        bytes32 messageId = IRouteMessenger(config.messenger).sendCrossChainMessage(
            IRouteMessenger.Message(config.otherChain,peer,IRouteMessenger.Fee(address(0),0),
            350000,new address[](0),abi.encode(id,amount,minShares)));
        emit Command(id,messageId);
        _send(id,amount);
    }

    function _send(bytes32 id,uint256 amount) private {
        config.token.forceApprove(config.bridge,amount);
        IRouteBridge(config.bridge).sendAndCall(IRouteBridge.Send(config.otherChain,config.otherBridge,
            peer,abi.encode(id),800000,350000,address(0),config.fallbackRecipient,address(0),0,0),amount);
        config.token.forceApprove(config.bridge,0);
    }

    function receiveTeleporterMessage(bytes32 chain,address sender,bytes calldata data) external {
        require(msg.sender == config.messenger && chain == config.otherChain && sender == peer && peer != address(0));
        if (address(config.pool) == address(0)) {
            (bytes32 manualId,address pool) = abi.decode(data,(bytes32,address));
            require(principal[manualId] > 0 && pool != address(0) && (confirmedPool == address(0) || confirmedPool == pool));
            confirmedPool = pool;
            return;
        }
        (bytes32 id,uint256 amount,uint256 minimum) = abi.decode(data,(bytes32,uint256,uint256));
        Position storage p = positions[id];
        require(amount > 0 && minimum > 0);
        if (p.expected != 0) { require(p.expected == amount && p.minShares == minimum); return; }
        p.expected = amount;
        p.minShares = minimum;
    }

    function receiveTokens(bytes32 chain,address originBridge,address sender,address token,uint256 amount,bytes calldata data) external {
        require(msg.sender == config.bridge && originBridge == config.otherBridge && chain == config.otherChain);
        require(peer != address(0) && sender == peer && token == address(config.token) && amount > 0);
        bytes32 id = abi.decode(data,(bytes32));
        Position storage p = positions[id];
        bool home = address(config.pool) == address(0);
        require(p.phase == (home ? Phase.Outbound : Phase.Available));
        p.phase = home ? Phase.Returned : Phase.Delivered;
        if (home) outstanding -= principal[id];
        p.assets = amount;
        config.token.safeTransferFrom(msg.sender,address(this),amount);
        emit Transition(id,p.phase,amount);
    }

    function invest(bytes32 id) external {
        Position storage p = positions[id];
        require(p.phase == Phase.Delivered && p.expected == p.assets && p.minShares > 0);
        uint256 amount = p.assets;
        p.phase = Phase.Invested;
        p.assets = 0;
        config.token.forceApprove(address(config.pool),amount);
        p.shares = config.pool.deposit(amount,address(this));
        require(p.shares >= p.minShares);
        investedOnce[id] = true;
        emit Transition(id,p.phase,amount);
    }

    function returnFunds(bytes32 id,uint256 minimum) external ownerOnly {
        Position storage p = positions[id];
        require(p.phase == Phase.Delivered || p.phase == Phase.Invested);
        uint256 amount = p.assets;
        if (p.phase == Phase.Invested) amount = config.pool.redeem(p.shares,address(this),address(this));
        require(amount >= minimum && amount > 0);
        p.assets = 0;
        p.shares = 0;
        p.phase = Phase.Returning;
        emit Transition(id,p.phase,amount);
        _send(id,amount);
    }

    function withdraw(bytes32 id) external ownerOnly {
        Position storage p = positions[id];
        require(p.phase == Phase.Returned && p.assets > 0);
        uint256 amount = p.assets;
        p.assets = 0;
        config.token.safeTransfer(msg.sender,amount);
        emit Withdrawn(id,amount);
    }
}
