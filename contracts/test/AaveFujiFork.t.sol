// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {AsyncRoute} from "../src/AsyncRoute.sol";
import {DeliveryFixture} from "./AsyncRoute.t.sol";
import {Dollar} from "./Treasury.t.sol";

interface FujiForkVm {
    function envOr(string calldata key, bool defaultValue) external returns (bool);
    function prank(address sender) external;
    function skip(bool skipTest) external;
}

interface StataFactory {
    function getStataToken(address asset) external view returns (address);
    function createStataTokens(address[] calldata assets) external returns (address[] memory);
}

contract AaveFujiForkTest {
    FujiForkVm private constant VM = FujiForkVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    IERC20 private constant TOKEN = IERC20(0x5425890298aed601595a70AB815c96711a31Bc65);
    StataFactory private constant FACTORY = StataFactory(0xc344A904BFd1E11AD58a18847940637C35f28ce4);
    address private constant TEST_TREASURY = 0xe5a5fD12e3f9360838A5FD36372499db5999C041;
    uint256 private constant AMOUNT = 100_000;
    bytes32 private constant SOURCE = 0x4629d736bcd8c3a7bd7eef1c872365e9db32dc06eacf57fed72a94db5d934443;
    bytes32 private constant TARGET = 0x7fc93d85c6d62c5b2ac0b519c87010ea5294012d1e407030d6acd0021cac10d5;

    function testRealFujiAavePoolWithLocalTransport() external {
        if (!VM.envOr("AWIS_CHECK_FUJI_FORK", false)) VM.skip(true);
        require(block.chainid == 43113, "run only on a local Fuji fork");
        address vault = FACTORY.getStataToken(address(TOKEN));
        if (vault == address(0)) {
            address[] memory assets = new address[](1);
            assets[0] = address(TOKEN);
            vault = FACTORY.createStataTokens(assets)[0];
        }
        IERC4626 pool = IERC4626(vault);
        require(pool.asset() == address(TOKEN), "unexpected Aave asset");

        DeliveryFixture transport = new DeliveryFixture(Dollar(address(TOKEN)));
        AsyncRoute.Config memory c = AsyncRoute.Config(TOKEN, IERC4626(address(0)), address(this),
            address(transport), address(transport), TARGET, address(transport), address(this));
        AsyncRoute source = new AsyncRoute(c);
        c.pool = pool;
        c.otherChain = SOURCE;
        AsyncRoute target = new AsyncRoute(c);
        source.bind(address(target));
        target.bind(address(source));
        transport.register(address(source), SOURCE);
        transport.register(address(target), TARGET);

        VM.prank(TEST_TREASURY);
        require(TOKEN.transfer(address(this), AMOUNT), "fork funding failed");
        require(TOKEN.approve(address(source), AMOUNT), "approval failed");
        uint256 expectedShares = pool.previewDeposit(AMOUNT);
        require(expectedShares > 0, "zero preview");
        bytes32 id = source.start(AMOUNT, 0, expectedShares);
        transport.deliver(1);
        transport.deliver(0);
        target.invest(id);
        (,, uint256 shares,,) = target.positions(id);
        require(shares >= expectedShares && pool.maxRedeem(address(target)) >= shares, "shares not redeemable");
        uint256 expectedReturn = pool.previewRedeem(shares);
        require(expectedReturn >= AMOUNT - 2, "unexpected exit loss");
        target.returnFunds(id, expectedReturn);
        transport.deliver(2);
        source.withdraw(id);
        require(source.outstanding() == 0 && TOKEN.balanceOf(address(this)) >= expectedReturn, "withdrawal did not reconcile");
    }
}
