// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {Treasury} from "../src/Treasury.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC4626} from "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";

contract Dollar is ERC20 {
    constructor() ERC20("Fixture", "TEST") { _mint(msg.sender, 1000e6); }
    function decimals() public pure override returns(uint8) { return 6; }
    function loss(address pool, uint256 amount) external { _burn(pool, amount); }
}

contract Pool is ERC4626 {
    bool public illiquid;
    constructor(Dollar token) ERC4626(token) ERC20("Pool","P") {}
    function freeze() external { illiquid = true; }
    function maxRedeem(address account) public view override returns(uint256) {
        return illiquid ? 0 : super.maxRedeem(account);
    }
}

interface Vm { function prank(address) external; function expectRevert() external; function warp(uint256) external; }
contract TreasuryTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    Dollar token;
    Pool pool;
    Treasury vault;
    address guardian = address(77);

    function setUp() public {
        token = new Dollar();
        pool = new Pool(token);
        vault = new Treasury(address(this),guardian,token,pool);
        token.approve(address(vault),600e6);
        vault.fund(600e6,400e6);
    }

    function check(uint256 idle,uint256 shares,uint256 estimate) internal view {
        (uint256 a,uint256 b,uint256 c) = vault.balances();
        require(a == idle && b == shares && c == estimate);
    }

    function testQuoteApproval() public {
        bytes32 id = keccak256("fixture");
        uint256 expiry = block.timestamp + 60;
        vault.approveQuote(id,address(token),address(pool),100,90,expiry);
        vm.expectRevert();
        vault.executeQuote(id,address(token),address(pool),101,90,expiry);
        vm.expectRevert();
        vault.executeQuote(bytes32(0),address(token),address(pool),100,90,expiry);
        vault.executeQuote(id,address(token),address(pool),100,90,expiry);
        vm.expectRevert();
        vault.executeQuote(id,address(token),address(pool),100,90,expiry);
        vault.approveQuote(id,address(token),address(pool),200,90,expiry);
        vm.warp(expiry);
        vm.expectRevert();
        vault.executeQuote(id,address(token),address(pool),200,90,expiry);
        check(600e6-100,100,100);
    }

    function testLifecycle() public {
        vault.allocate(500e6,500e6);
        vm.prank(guardian);
        vault.setPaused(true);
        vm.expectRevert();
        vault.allocate(1,1);
        vault.recall(200e6,200e6);
        check(300e6,300e6,300e6);
        vault.recall(300e6,300e6);
        vault.withdraw(600e6);
        check(0,0,0);
        require(token.balanceOf(address(this)) == 1000e6);
    }

    function testGainAndRounding() public {
        vault.allocate(100e6,100e6);
        token.transfer(address(pool),50e6);
        check(500e6,100e6,150e6-1);
        vault.recall(100e6,150e6-1);
        check(650e6-1,0,0);
    }

    function testLoss() public {
        vault.allocate(100e6,100e6);
        token.loss(address(pool),25e6);
        vault.recall(100e6,75e6);
        check(575e6,0,0);
    }

    function testRollback() public {
        token.approve(address(vault),1);
        vm.expectRevert();
        vault.fund(1,400e6);
        require(token.balanceOf(address(this)) == 400e6);
        vm.expectRevert();
        vault.allocate(100e6,100e6+1);
        check(600e6,0,0);
        vault.allocate(100e6,100e6);
        vm.expectRevert();
        vault.recall(1,2);
        pool.freeze();
        vm.expectRevert();
        vault.recall(1,1);
        check(500e6,100e6,100e6);
    }

    function testPermissions() public {
        vm.prank(guardian);
        vm.expectRevert();
        vault.withdraw(1);
        vm.prank(guardian);
        vm.expectRevert();
        vault.allocate(1,1);
        vm.prank(guardian);
        vm.expectRevert();
        vault.setPaused(false);
    }
}
