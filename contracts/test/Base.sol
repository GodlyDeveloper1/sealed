// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {SealedFactory} from "../src/SealedFactory.sol";
import {SealVault} from "../src/SealVault.sol";
import {SealedToken} from "../src/SealedToken.sol";
import {SealBadge} from "../src/SealBadge.sol";
import {PQ} from "../src/PQ.sol";

interface IFfi { function ffi(string[] calldata) external returns (bytes memory); }

/// @dev Foundry has no X Layer precompile, so this stands in at the same address and
/// answers with OKX's own SDK: signatures in these tests are real ML-DSA / SLH-DSA.
contract SdkPrecompile {
    address constant VM = address(uint160(uint256(keccak256("hevm cheat code"))));
    string scheme;

    fallback(bytes calldata input) external returns (bytes memory) {
        bool ml = address(this) == PQ.ML_DSA_65;
        if (ml ? input.length < 5261 : input.length != 7920) return abi.encode(uint256(0));
        string[] memory c = new string[](5);
        (c[0], c[1], c[2], c[3], c[4]) = ("node", "tools/pq.mjs", "verify", ml ? "ml" : "slh", _hex(input));
        return IFfi(VM).ffi(c);
    }

    function _hex(bytes calldata d) private pure returns (string memory) {
        bytes memory o = new bytes(2 + d.length * 2);
        (o[0], o[1]) = ("0", "x");
        for (uint256 i; i < d.length; i++) {
            o[2 + i * 2] = bytes16("0123456789abcdef")[uint8(d[i]) >> 4];
            o[3 + i * 2] = bytes16("0123456789abcdef")[uint8(d[i]) & 15];
        }
        return string(o);
    }
}

/// @dev Always says yes. Only used to fuzz the sale maths, never in the attack lab.
contract YesPrecompile {
    fallback(bytes calldata) external returns (bytes memory) { return abi.encode(uint256(1)); }
}

abstract contract Base is Test {
    SealedFactory factory;
    SealVault vault;
    SealedToken token;
    address creator = makeAddr("creator");
    address treasury = makeAddr("treasury");
    address buyer = makeAddr("buyer");
    address thief = makeAddr("thief");
    uint256 constant FEE = 0.001 ether;

    SealVault.Scheme constant ML = SealVault.Scheme.MLDSA65;
    SealVault.Scheme constant SLH = SealVault.Scheme.SLHDSA128S;

    function _setUp(bool real) internal {
        address impl = real ? address(new SdkPrecompile()) : address(new YesPrecompile());
        vm.etch(PQ.ML_DSA_65, impl.code);
        vm.etch(PQ.SLH_DSA_128S, impl.code);
        if (real) {
            vm.allowCheatcodes(PQ.ML_DSA_65);
            vm.allowCheatcodes(PQ.SLH_DSA_128S);
        }
        vm.deal(creator, 100 ether);
        vm.deal(buyer, 1000 ether);
        vm.deal(thief, 100 ether);
        factory = new SealedFactory(treasury, FEE, 10 ether);
    }

    function _params() internal view virtual returns (SealedFactory.Params memory p) {
        p = SealedFactory.Params("Test Coin", "TEST", "ipfs://x", 1000, 48 hours, "", 0);
    }

    function _launch(SealedFactory.Params memory p, uint256 first) internal {
        bytes memory k = pk("ml", "creator");
        bytes memory s = sign("ml", "creator", factory.launchDigest(creator, p));
        vm.prank(creator);
        (address t, address v) = factory.launch{value: FEE + first}(p, k, s);
        (token, vault) = (SealedToken(t), SealVault(v));
    }

    function _node(string memory cmd, string memory scheme, string memory who, bytes32 d) private returns (bytes memory) {
        string[] memory c = new string[](6);
        (c[0], c[1], c[2], c[3], c[4], c[5]) = ("node", "tools/pq.mjs", cmd, scheme, who, vm.toString(d));
        return vm.ffi(c);
    }

    function pk(string memory scheme, string memory who) internal returns (bytes memory) { return _node("pk", scheme, who, 0); }
    function sign(string memory scheme, string memory who, bytes32 d) internal returns (bytes memory) { return _node("sign", scheme, who, d); }

    function buy(address who, uint256 amount) internal returns (uint256) {
        vm.prank(who);
        return vault.buy{value: amount}(0, block.timestamp);
    }

    function sellAll(address who) internal returns (uint256) {
        uint256 b = token.balanceOf(who);
        vm.prank(who);
        return vault.sell(b, 0, block.timestamp);
    }
}
