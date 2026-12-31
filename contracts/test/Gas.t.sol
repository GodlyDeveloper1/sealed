// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "./Base.sol";
import {console} from "forge-std/console.sol";

/// @dev Prints execution gas. Add 21,000 + calldata for a full transaction.
contract GasTest is Base {
    function test_gasReport() public {
        _setUp(false);
        uint256 g = gasleft();
        new SealedFactory(treasury, FEE, 10 ether);
        console.log("deploy factory+token+vault+badge", g - gasleft());
        SealedFactory.Params memory p = _params();
        bytes memory k = new bytes(1952);
        bytes memory s = new bytes(3309);
        vm.prank(creator);
        g = gasleft();
        (, address v) = factory.launch{value: FEE + 1 ether}(p, k, s);
        console.log("launch", g - gasleft());
        vault = SealVault(v);
        vm.prank(buyer);
        g = gasleft();
        vault.buy{value: 1 ether}(0, block.timestamp);
        console.log("buy", g - gasleft());
    }
}
