// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {PQ} from "./PQ.sol";
import {SealedToken} from "./SealedToken.sol";

/// @title SealVault - one per token: runs the sale, holds the OKB and the dev allocation
/// @notice Traders buy and sell freely, always. Everything the creator can do needs a
/// post-quantum signature, twice (to queue and to execute), with a public wait between.
/// No function here checks msg.sender for authority: an ordinary wallet key has no powers.
contract SealVault {
    enum Kind { WithdrawLiquidity, UnlockDev, ClaimFees, SetCreatorFee, RotateKey, SetCreator }
    enum State { None, Queued, Executed, Cancelled }
    enum Scheme { MLDSA65, SLHDSA128S }

    struct Action {
        Kind kind;
        State state;
        uint40 readyAt;
        address to;
        uint256 value; // amount, fee in bps, or the new key hash, depending on kind
    }

    struct Init {
        address token;
        address treasury;
        address creator;
        bytes32 keyHash;
        bytes32 recoveryHash;
        uint40 delay;
        uint256 devAllocation;
        uint256 virtualOkb;
    }

    bytes32 public constant DOMAIN = keccak256("Sealed.SealVault.v1");
    uint256 public constant PLATFORM_FEE_BPS = 50;
    uint256 public constant MAX_CREATOR_FEE_BPS = 100;
    /// @notice A ready action must run inside this window, so nobody can queue once and strike months later.
    uint40 public constant GRACE = 3 days;

    address public token;
    address public treasury;
    address public creator; // display only: carries no authority
    uint40 public delay;
    uint16 public creatorFeeBps;
    bool private _entered;

    bytes32 public keyHash; // keccak256 of the ML-DSA-65 public key
    bytes32 public recoveryHash; // keccak256 of the SLH-DSA public key, or zero
    bytes32 public pendingKeyHash; // must prove it can sign before it takes over

    uint256 public nonce;
    uint256 public actionCount;
    mapping(uint256 => Action) public actions;

    uint256 public virtualOkb;
    uint256 public reserveOkb; // real OKB backing the curve
    uint256 public reserveToken; // tokens still in the curve
    uint256 public devAllocation; // sealed tokens
    uint256 public creatorFees;
    uint256 public platformFees;
    uint256 public liquidityWithdrawn;
    uint256 public blockedAttempts;

    event Trade(address indexed trader, bool indexed isBuy, uint256 okb, uint256 tokens, uint256 reserveOkb, uint256 reserveToken);
    event Queued(uint256 indexed id, Kind indexed kind, address to, uint256 value, uint256 readyAt, uint256 expiresAt);
    event Executed(uint256 indexed id, Kind indexed kind, address to, uint256 value);
    event Cancelled(uint256 indexed id);
    event AttemptBlocked(address indexed by, uint256 indexed id, bytes4 reason);
    event KeyRotated(bytes32 indexed oldHash, bytes32 indexed newHash);
    event PlatformFeesSwept(uint256 amount);

    error AlreadyInitialized();
    error BadSignature();
    error NotQueued();
    error TooEarly();
    error Expired();
    error BadAction();
    error Slippage();
    error DeadlinePassed();
    error InsufficientLiquidity();
    error TransferFailed();
    error Reentrancy();
    error Unauthorized();

    modifier lock() {
        if (_entered) revert Reentrancy();
        _entered = true;
        _;
        _entered = false;
    }

    constructor() {
        token = address(1); // locks the implementation
    }

    function initialize(Init calldata i) external {
        if (token != address(0)) revert AlreadyInitialized();
        token = i.token;
        treasury = i.treasury;
        creator = i.creator;
        keyHash = i.keyHash;
        recoveryHash = i.recoveryHash;
        delay = i.delay;
        creatorFeeBps = 50;
        virtualOkb = i.virtualOkb;
        devAllocation = i.devAllocation;
        reserveToken = SealedToken(i.token).totalSupply() - i.devAllocation;
    }

    // ------------------------------------------------------------------ trading

    function buy(uint256 minTokens, uint256 deadline) external payable lock returns (uint256 out) {
        if (block.timestamp > deadline) revert DeadlinePassed();
        out = _buy(msg.value, minTokens);
        SealedToken(token).transfer(msg.sender, out);
        emit Trade(msg.sender, true, msg.value, out, reserveOkb, reserveToken);
    }

    /// @notice The creator's first buy. The tokens stay sealed here with the dev allocation.
    function buySealed(uint256 minTokens) external payable lock returns (uint256 out) {
        out = _buy(msg.value, minTokens);
        devAllocation += out;
        emit Trade(address(this), true, msg.value, out, reserveOkb, reserveToken);
    }

    /// @notice Open at all times, including while a sealed action is waiting.
    function sell(uint256 tokens, uint256 minOkb, uint256 deadline) external lock returns (uint256 out) {
        if (block.timestamp > deadline) revert DeadlinePassed();
        uint256 gross;
        (out, gross) = _quoteSell(tokens);
        if (gross > reserveOkb) revert InsufficientLiquidity();
        if (out < minOkb || out == 0) revert Slippage();
        uint256 platform = gross * PLATFORM_FEE_BPS / 10_000;
        platformFees += platform;
        creatorFees += gross - out - platform;
        reserveOkb -= gross;
        reserveToken += tokens;
        SealedToken(token).transferFrom(msg.sender, address(this), tokens);
        _send(msg.sender, out);
        emit Trade(msg.sender, false, out, tokens, reserveOkb, reserveToken);
    }

    function quoteBuy(uint256 okbIn) public view returns (uint256) {
        uint256 net = okbIn - _fees(okbIn);
        return reserveToken * net / (virtualOkb + reserveOkb + net);
    }

    function quoteSell(uint256 tokens) external view returns (uint256 out) {
        uint256 gross;
        (out, gross) = _quoteSell(tokens);
        if (gross > reserveOkb) revert InsufficientLiquidity();
    }

    /// @notice OKB per whole token, scaled by 1e18.
    function price() external view returns (uint256) {
        return reserveToken == 0 ? 0 : (virtualOkb + reserveOkb) * 1e18 / reserveToken;
    }

    // ------------------------------------------------------------ sealed actions

    /// @notice What the key signs to queue. Binds chain, vault, nonce and every field of the action.
    function queueDigest(Kind kind, address to, uint256 value) public view returns (bytes32) {
        return keccak256(abi.encode(DOMAIN, "queue", block.chainid, address(this), nonce, kind, to, value));
    }

    function executeDigest(uint256 id) public view returns (bytes32) {
        Action memory a = actions[id];
        return keccak256(abi.encode(DOMAIN, "execute", block.chainid, address(this), nonce, id, a.kind, a.to, a.value));
    }

    function cancelDigest(uint256 id) public view returns (bytes32) {
        return keccak256(abi.encode(DOMAIN, "cancel", block.chainid, address(this), nonce, id));
    }

    function acceptKeyDigest() public view returns (bytes32) {
        return keccak256(abi.encode(DOMAIN, "acceptKey", block.chainid, address(this), nonce, pendingKeyHash));
    }

    /// @notice Step 1: announce. The recovery key may queue RotateKey and nothing else.
    function queue(Kind kind, address to, uint256 value, Scheme scheme, bytes calldata pk, bytes calldata sig)
        external
        returns (uint256 id)
    {
        if (scheme == Scheme.SLHDSA128S && kind != Kind.RotateKey) revert Unauthorized();
        _checkAction(kind, to, value);
        _useSignature(scheme, pk, queueDigest(kind, to, value), sig);
        id = ++actionCount;
        uint40 readyAt = uint40(block.timestamp) + delay;
        actions[id] = Action(kind, State.Queued, readyAt, to, value);
        emit Queued(id, kind, to, value, readyAt, readyAt + GRACE);
    }

    /// @notice Step 2: after the wait, sign again to run it.
    function execute(uint256 id, Scheme scheme, bytes calldata pk, bytes calldata sig) external lock {
        bytes4 why = _whyBlocked(id, scheme, pk, sig);
        if (why != 0) _revertWith(why);
        _run(id);
    }

    /// @notice Same checks as execute, but a failure is recorded onchain instead of reverting.
    /// Used by the public attack lab. It counts tries, not distinct attackers.
    function tryExecute(uint256 id, Scheme scheme, bytes calldata pk, bytes calldata sig) external lock returns (bool) {
        bytes4 why = _whyBlocked(id, scheme, pk, sig);
        if (why != 0) {
            blockedAttempts++;
            emit AttemptBlocked(msg.sender, id, why);
            return false;
        }
        _run(id);
        return true;
    }

    /// @notice Either key can cancel, so a stolen main key can be stopped by the recovery key.
    function cancel(uint256 id, Scheme scheme, bytes calldata pk, bytes calldata sig) external {
        if (actions[id].state != State.Queued) revert NotQueued();
        _useSignature(scheme, pk, cancelDigest(id), sig);
        actions[id].state = State.Cancelled;
        emit Cancelled(id);
    }

    /// @notice A new key takes over only after proving it can sign, so a typo cannot brick the vault.
    function acceptKey(bytes calldata pk, bytes calldata sig) external {
        bytes32 next = pendingKeyHash;
        if (next == 0 || keccak256(pk) != next || !PQ.mldsa(pk, acceptKeyDigest(), sig)) revert BadSignature();
        nonce++;
        emit KeyRotated(keyHash, next);
        keyHash = next;
        pendingKeyHash = 0;
    }

    /// @notice Anyone may push platform fees to the fixed treasury.
    function sweepPlatformFees() external lock {
        uint256 amount = platformFees;
        platformFees = 0;
        _send(treasury, amount);
        emit PlatformFeesSwept(amount);
    }

    // ----------------------------------------------------------------- internals

    function _whyBlocked(uint256 id, Scheme scheme, bytes calldata pk, bytes calldata sig) private view returns (bytes4) {
        Action storage a = actions[id];
        if (a.state != State.Queued) return NotQueued.selector;
        if (scheme == Scheme.SLHDSA128S && a.kind != Kind.RotateKey) return Unauthorized.selector;
        if (!_verify(scheme, pk, executeDigest(id), sig)) return BadSignature.selector;
        if (block.timestamp < a.readyAt) return TooEarly.selector;
        if (block.timestamp > a.readyAt + GRACE) return Expired.selector;
        return 0;
    }

    function _run(uint256 id) private {
        Action storage a = actions[id];
        a.state = State.Executed;
        nonce++;
        (Kind kind, address to, uint256 value) = (a.kind, a.to, a.value);
        _checkAction(kind, to, value);
        if (kind == Kind.WithdrawLiquidity) {
            reserveOkb -= value;
            liquidityWithdrawn += value;
            _send(to, value);
        } else if (kind == Kind.UnlockDev) {
            devAllocation -= value;
            SealedToken(token).transfer(to, value);
        } else if (kind == Kind.ClaimFees) {
            creatorFees -= value;
            _send(to, value);
        } else if (kind == Kind.SetCreatorFee) {
            creatorFeeBps = uint16(value);
        } else if (kind == Kind.RotateKey) {
            pendingKeyHash = bytes32(value);
        } else {
            creator = to;
        }
        emit Executed(id, kind, to, value);
    }

    function _checkAction(Kind kind, address to, uint256 value) private view {
        bool ok;
        if (kind == Kind.WithdrawLiquidity) ok = to != address(0) && value != 0 && value <= reserveOkb;
        else if (kind == Kind.UnlockDev) ok = to != address(0) && value != 0 && value <= devAllocation;
        else if (kind == Kind.ClaimFees) ok = to != address(0) && value != 0 && value <= creatorFees;
        else if (kind == Kind.SetCreatorFee) ok = value <= MAX_CREATOR_FEE_BPS;
        else if (kind == Kind.RotateKey) ok = value != 0;
        else ok = to != address(0);
        if (!ok) revert BadAction();
    }

    function _useSignature(Scheme scheme, bytes calldata pk, bytes32 digest, bytes calldata sig) private {
        if (!_verify(scheme, pk, digest, sig)) revert BadSignature();
        nonce++;
    }

    function _verify(Scheme scheme, bytes calldata pk, bytes32 digest, bytes calldata sig) private view returns (bool) {
        if (scheme == Scheme.MLDSA65) return keccak256(pk) == keyHash && PQ.mldsa(pk, digest, sig);
        return recoveryHash != 0 && keccak256(pk) == recoveryHash && PQ.slhdsa(pk, digest, sig);
    }

    function _buy(uint256 okbIn, uint256 minTokens) private returns (uint256 out) {
        out = quoteBuy(okbIn);
        if (out == 0 || out < minTokens) revert Slippage();
        uint256 platform = okbIn * PLATFORM_FEE_BPS / 10_000;
        uint256 fees = _fees(okbIn);
        platformFees += platform;
        creatorFees += fees - platform;
        reserveOkb += okbIn - fees;
        reserveToken -= out;
    }

    function _quoteSell(uint256 tokens) private view returns (uint256 out, uint256 gross) {
        gross = (virtualOkb + reserveOkb) * tokens / (reserveToken + tokens);
        out = gross - _fees(gross);
    }

    function _fees(uint256 amount) private view returns (uint256) {
        return amount * PLATFORM_FEE_BPS / 10_000 + amount * creatorFeeBps / 10_000;
    }

    function _send(address to, uint256 amount) private {
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    function _revertWith(bytes4 selector) private pure {
        assembly ("memory-safe") {
            mstore(0, selector)
            revert(0, 4)
        }
    }
}
