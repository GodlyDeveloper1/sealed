// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {PQ} from "./PQ.sol";
import {SealedToken} from "./SealedToken.sol";
import {SealVault} from "./SealVault.sol";
import {SealBadge} from "./SealBadge.sol";

/// @title SealedFactory - launches a token, its vault and its badge in one transaction
/// @notice No owner and no settings. Fee, treasury and curve are fixed at deployment.
contract SealedFactory {
    struct Params {
        string name;
        string symbol;
        string uri;
        uint256 devBps; // share of supply sealed for the creator
        uint40 delay; // wait between queue and execute
        bytes recoveryKey; // optional SLH-DSA-SHA2-128s public key (32 bytes) or empty
        uint256 minFirstBuy;
    }

    struct Launch {
        address token;
        address vault;
        address creator;
        uint40 createdAt;
    }

    bytes32 public constant DOMAIN = keccak256("Sealed.SealedFactory.v1");
    uint256 public constant MAX_DEV_BPS = 2_000;
    uint40 public constant MIN_DELAY = 6 hours;
    uint40 public constant MAX_DELAY = 30 days;

    address public immutable tokenImpl;
    address public immutable vaultImpl;
    SealBadge public immutable badge;
    address public immutable treasury;
    uint256 public immutable launchFee;
    uint256 public immutable virtualOkb;

    Launch[] public launches;
    mapping(address => address) public vaultOfToken;
    mapping(address => uint256) public launchNonce;

    event Launched(
        uint256 indexed id, address indexed token, address indexed creator, address vault,
        string name, string symbol, string uri, uint256 devBps, uint40 delay, bytes pqPublicKey, bytes recoveryKey
    );

    error BadParams();
    error BadSignature();
    error FeeTooLow();
    error TransferFailed();

    constructor(address treasury_, uint256 launchFee_, uint256 virtualOkb_) {
        if (treasury_ == address(0) || virtualOkb_ == 0) revert BadParams();
        tokenImpl = address(new SealedToken());
        vaultImpl = address(new SealVault());
        badge = new SealBadge();
        (treasury, launchFee, virtualOkb) = (treasury_, launchFee_, virtualOkb_);
    }

    /// @notice What the creator's new key signs. Proves the key works before anything is locked to it.
    function launchDigest(address creator, Params calldata p) public view returns (bytes32) {
        return keccak256(abi.encode(DOMAIN, block.chainid, address(this), creator, launchNonce[creator], p));
    }

    function launch(Params calldata p, bytes calldata pk, bytes calldata sig)
        external
        payable
        returns (address token, address vault)
    {
        if (msg.value < launchFee) revert FeeTooLow();
        if (
            bytes(p.name).length == 0 || bytes(p.name).length > 32 || bytes(p.symbol).length == 0
                || bytes(p.symbol).length > 12 || bytes(p.uri).length > 512 || p.devBps > MAX_DEV_BPS
                || p.delay < MIN_DELAY || p.delay > MAX_DELAY
                || (p.recoveryKey.length != 0 && p.recoveryKey.length != PQ.SLH_PK)
        ) revert BadParams();
        if (!PQ.mldsa(pk, launchDigest(msg.sender, p), sig)) revert BadSignature();
        launchNonce[msg.sender]++;

        token = _clone(tokenImpl);
        vault = _clone(vaultImpl);
        SealedToken(token).initialize(p.name, p.symbol, p.uri, vault);
        SealVault(vault).initialize(
            SealVault.Init({
                token: token,
                treasury: treasury,
                creator: msg.sender,
                keyHash: keccak256(pk),
                recoveryHash: p.recoveryKey.length == 0 ? bytes32(0) : keccak256(p.recoveryKey),
                delay: p.delay,
                devAllocation: SealedToken(token).totalSupply() * p.devBps / 10_000,
                virtualOkb: virtualOkb
            })
        );
        vaultOfToken[token] = vault;
        launches.push(Launch(token, vault, msg.sender, uint40(block.timestamp)));
        badge.mint(msg.sender, vault);
        emit Launched(launches.length - 1, token, msg.sender, vault, p.name, p.symbol, p.uri, p.devBps, p.delay, pk, p.recoveryKey);

        uint256 first = msg.value - launchFee;
        if (first != 0) SealVault(vault).buySealed{value: first}(p.minFirstBuy);
        (bool ok,) = treasury.call{value: launchFee}("");
        if (!ok) revert TransferFailed();
    }

    function launchCount() external view returns (uint256) {
        return launches.length;
    }

    /// @dev EIP-1167 minimal proxy
    function _clone(address impl) private returns (address c) {
        bytes memory code = abi.encodePacked(
            hex"3d602d80600a3d3981f3363d3d373d3d3d363d73", impl, hex"5af43d82803e903d91602b57fd5bf3"
        );
        assembly ("memory-safe") { c := create(0, add(code, 32), mload(code)) }
        if (c == address(0)) revert TransferFailed();
    }
}
