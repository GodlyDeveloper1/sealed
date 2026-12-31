// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title PQ - calls X Layer's native post-quantum signature precompiles
/// @notice Addresses, field order and lengths come from okx/xlayer-sdk, pqc/js/README.md.
/// Every failure mode (wrong length, precompile switched off, out of gas) returns false,
/// so whatever is guarded stays locked.
library PQ {
    address internal constant ML_DSA_65 = address(bytes20(hex"786c617965720000000000000000000000000100"));
    address internal constant SLH_DSA_128S = address(bytes20(hex"786c617965720000000000000000000000000101"));

    uint256 internal constant ML_PK = 1952;
    uint256 internal constant ML_SIG = 3309;
    uint256 internal constant SLH_PK = 32;
    uint256 internal constant SLH_SIG = 7856;

    /// @dev Input: pk || sig || msg
    function mldsa(bytes calldata pk, bytes32 digest, bytes calldata sig) internal view returns (bool) {
        if (pk.length != ML_PK || sig.length != ML_SIG) return false;
        return _ask(ML_DSA_65, abi.encodePacked(pk, sig, digest));
    }

    /// @dev Input: pk || msg || sig (the order differs from ML-DSA)
    function slhdsa(bytes calldata pk, bytes32 digest, bytes calldata sig) internal view returns (bool) {
        if (pk.length != SLH_PK || sig.length != SLH_SIG) return false;
        return _ask(SLH_DSA_128S, abi.encodePacked(pk, digest, sig));
    }

    function _ask(address precompile, bytes memory input) private view returns (bool) {
        (bool ok, bytes memory out) = precompile.staticcall(input);
        // An inactive precompile succeeds with empty output, so the length check matters.
        return ok && out.length == 32 && abi.decode(out, (uint256)) == 1;
    }
}
