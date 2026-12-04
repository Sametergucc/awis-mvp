// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {AsyncRoute,IRouteBridge,IRouteMessenger} from "../src/AsyncRoute.sol";
import {Dollar,Pool,Vm} from "./Treasury.t.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";

// Two logical networks, one escrow and a manually scheduled delivery queue.
contract DeliveryFixture is IRouteBridge, IRouteMessenger {
    Dollar immutable token;
    constructor(Dollar t) {token=t;}
    struct Packet { address from; address to; bytes32 chain; bytes payload; uint256 amount; }
    mapping(address => bytes32) public network;
    Packet[] private queue;
    function packetCount() external view returns(uint256) {return queue.length;}
    function register(address endpoint,bytes32 chain) external {network[endpoint]=chain;}
    function sendCrossChainMessage(Message calldata m) external returns(bytes32) {
        require(network[m.recipient] == m.chain);
        queue.push(Packet(msg.sender,m.recipient,network[msg.sender],m.data,0));
        return bytes32(queue.length);
    }
    function sendAndCall(Send calldata m,uint256 amount) external {
        require(network[m.recipient] == m.chain && m.remote == address(this));
        token.transferFrom(msg.sender,address(this),amount);
        queue.push(Packet(msg.sender,m.recipient,network[msg.sender],m.payload,amount));
    }
    function deliver(uint256 i) external {
        Packet storage p=queue[i];
        if (p.amount==0) AsyncRoute(p.to).receiveTeleporterMessage(p.chain,p.from,p.payload);
        else {
            token.approve(p.to,p.amount);
            AsyncRoute(p.to).receiveTokens(p.chain,address(this),p.from,address(token),p.amount,p.payload);
        }
    }
}

contract AsyncRouteTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    Dollar token;
    Pool pool;
    DeliveryFixture transport;
    AsyncRoute home;
    AsyncRoute remote;
    bytes32 constant A=bytes32(uint256(1));
    bytes32 constant B=bytes32(uint256(2));

    function setUp() public {
        token=new Dollar();
        pool=new Pool(token);
        transport=new DeliveryFixture(token);
        AsyncRoute.Config memory c=AsyncRoute.Config(token,IERC4626(address(0)),address(this),
            address(transport),address(transport),B,address(transport),address(this));
        home=new AsyncRoute(c);
        c.pool=pool;
        c.otherChain=A;
        remote=new AsyncRoute(c);
        home.bind(address(remote));
        remote.bind(address(home));
        transport.register(address(home),A);
        transport.register(address(remote),B);
        token.approve(address(home),100e6);
    }

    function testAssetFirstAndReturn() public {
        bytes32 id=home.start(100e6,900e6,100e6);
        transport.deliver(1);
        vm.expectRevert();
        remote.invest(id);
        vm.expectRevert();
        transport.deliver(1);
        transport.deliver(0);
        transport.deliver(0);
        remote.invest(id);
        vm.expectRevert();
        remote.invest(id);
        token.transfer(address(pool),10e6);
        require(home.outstanding()==100e6);
        remote.returnFunds(id,109e6);
        require(home.outstanding()==100e6);
        vm.warp(block.timestamp+30 days);
        vm.expectRevert();
        home.withdraw(id);
        transport.deliver(2);
        require(home.outstanding()==0);
        home.withdraw(id);
        require(token.balanceOf(address(this))==1000e6-1);
        require(token.balanceOf(address(pool))==1 && token.balanceOf(address(transport))==0);
        vm.expectRevert();
        transport.deliver(2);
    }

    function testPolicyConcurrencyLossAndRevocation() public {
        address op=address(88);
        AsyncRoute.Policy memory policy=AsyncRoute.Policy(op,150e6,1,block.timestamp+600,100e6);
        vm.expectRevert();
        home.setPolicy(policy);
        bytes32 first=home.start(100e6,900e6,100e6);
        transport.deliver(0);
        transport.deliver(1);
        remote.invest(first);
        remote.confirmInvestment(first);
        transport.deliver(2);
        home.setPolicy(policy);
        token.loss(address(pool),25e6);
        require(home.outstanding()==100e6);
        token.approve(address(home),100e6);
        vm.prank(op);
        home.automate(1,bytes32(uint256(1)),block.timestamp+30,block.timestamp,50e6,1,2);
        vm.prank(op);
        vm.expectRevert();
        home.automate(1,bytes32(uint256(2)),block.timestamp+30,block.timestamp,50e6,1,2);
        vm.prank(op);
        vm.expectRevert();
        home.setPolicy(policy);
        vm.prank(op);
        vm.expectRevert();
        home.withdraw(first);
        home.revokePolicy();
        vm.prank(op);
        vm.expectRevert();
        home.automate(1,bytes32(uint256(3)),block.timestamp+30,block.timestamp,1,1,2);
        transport.deliver(3);
        transport.deliver(4);
        remote.returnFunds(first,75e6);
        transport.deliver(5);
        require(home.outstanding()==50e6);
    }

    function testRejectedAllocationReturnsCustodiedFunds() public {
        bytes32 id=home.start(100e6,900e6,101e6);
        transport.deliver(0);
        vm.expectRevert();
        remote.invest(id);
        transport.deliver(1);
        vm.expectRevert();
        remote.invest(id);
        (AsyncRoute.Phase state,uint256 assets,uint256 shares,,)=remote.positions(id);
        require(state==AsyncRoute.Phase.Delivered && assets==100e6 && shares==0);
        require(token.balanceOf(address(remote))==100e6);
        remote.returnFunds(id,100e6);
        transport.deliver(2);
        home.withdraw(id);
        require(token.balanceOf(address(this))==1000e6);
    }

    function testRejectWrongOrigin() public {
        bytes memory command=abi.encode(bytes32(uint256(1)),1,1);
        vm.prank(address(transport));
        vm.expectRevert();
        remote.receiveTeleporterMessage(B,address(home),command);
        vm.prank(address(transport));
        vm.expectRevert();
        remote.receiveTeleporterMessage(A,address(this),command);
    }
}
