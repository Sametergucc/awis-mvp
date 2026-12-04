// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC4626, IERC20} from "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";

/// Technical Fuji/Dispatch fixture. The only source of yield is token donations.
contract TestnetPool is ERC4626 {
    constructor(IERC20 remoteToken) ERC20("AWIS Dispatch Test Share", "awTEST") ERC4626(remoteToken) {}
}
