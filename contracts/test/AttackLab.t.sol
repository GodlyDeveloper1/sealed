// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "./Base.sol";

/// @title Attack lab - every test here is an attempt to take the money. Real PQ signatures throughout.
contract AttackLabTest is Base {
    SealVault.Kind constant PULL = SealVault.Kind.WithdrawLiquidity;

    function _params() internal view override returns (SealedFactory.Params memory p) {
        p = super._params();
        p.recoveryKey = recoveryPk;
    }

    bytes recoveryPk;
    bytes mlPk;

    function setUp() public {
        _setUp(true);
        recoveryPk = pk("slh", "recovery");
        mlPk = pk("ml", "creator");
        _launch(_params(), 0);
        buy(buyer, 5 ether);
    }

    function _queue(SealVault.Kind k, address to, uint256 v) internal returns (uint256) {
        return vault.queue(k, to, v, ML, mlPk, sign("ml", "creator", vault.queueDigest(k, to, v)));
    }

    function _exec(uint256 id) internal {
        vault.execute(id, ML, mlPk, sign("ml", "creator", vault.executeDigest(id)));
    }

    // 1. stolen wallet key
    function test_stolenWalletKey_cannotQueueAPull() public {
        vm.prank(creator); // the thief has the creator's ECDSA key
        vm.expectRevert(SealVault.BadSignature.selector);
        vault.queue(PULL, thief, 1 ether, ML, mlPk, new bytes(3309));
    }

    function test_stolenWalletKey_signingWithOwnPQKeyFails() public {
        bytes memory k = pk("ml", "thief");
        bytes memory s = sign("ml", "thief", vault.queueDigest(PULL, thief, 1 ether));
        vm.prank(creator);
        vm.expectRevert(SealVault.BadSignature.selector);
        vault.queue(PULL, thief, 1 ether, ML, k, s);
    }

    function test_stolenWalletKey_cannotMoveDevTokensThroughTheToken() public {
        vm.startPrank(creator);
        vm.expectRevert(SealedToken.InsufficientAllowance.selector);
        token.transferFrom(address(vault), thief, 1);
        vm.stopPrank();
    }

    // 2. wrong signature
    function test_wrongSignature_onExecuteFails() public {
        uint256 id = _queue(PULL, creator, 1 ether);
        skip(48 hours);
        bytes memory s = sign("ml", "thief", vault.executeDigest(id));
        vm.expectRevert(SealVault.BadSignature.selector);
        vault.execute(id, ML, mlPk, s);
    }

    function test_oneFlippedBit_fails() public {
        uint256 id = _queue(PULL, creator, 1 ether);
        skip(48 hours);
        bytes memory s = sign("ml", "creator", vault.executeDigest(id));
        s[100] ^= 0x01;
        vm.expectRevert(SealVault.BadSignature.selector);
        vault.execute(id, ML, mlPk, s);
    }

    function test_changingTheRecipient_fails() public {
        bytes memory s = sign("ml", "creator", vault.queueDigest(PULL, creator, 1 ether));
        vm.expectRevert(SealVault.BadSignature.selector);
        vault.queue(PULL, thief, 1 ether, ML, mlPk, s);
    }

    function test_queueSignature_cannotExecute() public {
        bytes memory s = sign("ml", "creator", vault.queueDigest(PULL, creator, 1 ether));
        uint256 id = vault.queue(PULL, creator, 1 ether, ML, mlPk, s);
        skip(48 hours);
        vm.expectRevert(SealVault.BadSignature.selector);
        vault.execute(id, ML, mlPk, s);
    }

    // 3. replay
    function test_replay_sameExecutionFails() public {
        uint256 id = _queue(PULL, creator, 1 ether);
        skip(48 hours);
        bytes memory s = sign("ml", "creator", vault.executeDigest(id));
        vault.execute(id, ML, mlPk, s);
        vm.expectRevert(SealVault.NotQueued.selector);
        vault.execute(id, ML, mlPk, s);
    }

    function test_replay_sameQueueSignatureFails() public {
        bytes memory s = sign("ml", "creator", vault.queueDigest(PULL, creator, 1 ether));
        vault.queue(PULL, creator, 1 ether, ML, mlPk, s);
        vm.expectRevert(SealVault.BadSignature.selector);
        vault.queue(PULL, creator, 1 ether, ML, mlPk, s);
    }

    function test_replay_onAnotherVaultWithTheSameKeyFails() public {
        SealVault first = vault;
        bytes memory s = sign("ml", "creator", first.queueDigest(PULL, creator, 1 ether));
        _launch(_params(), 0);
        buy(buyer, 5 ether);
        vm.expectRevert(SealVault.BadSignature.selector);
        vault.queue(PULL, creator, 1 ether, ML, mlPk, s);
    }

    function test_replay_onAnotherChainFails() public {
        bytes memory s = sign("ml", "creator", vault.queueDigest(PULL, creator, 1 ether));
        vm.chainId(1952);
        vm.expectRevert(SealVault.BadSignature.selector);
        vault.queue(PULL, creator, 1 ether, ML, mlPk, s);
    }

    // 4. the clock
    function test_beforeTimelock_fails() public {
        uint256 id = _queue(PULL, creator, 1 ether);
        bytes memory s = sign("ml", "creator", vault.executeDigest(id));
        skip(48 hours - 1);
        vm.expectRevert(SealVault.TooEarly.selector);
        vault.execute(id, ML, mlPk, s);
        skip(1);
        vault.execute(id, ML, mlPk, s);
        assertEq(vault.liquidityWithdrawn(), 1 ether);
    }

    function test_oldQueuedAction_expires() public {
        uint256 id = _queue(PULL, creator, 1 ether);
        skip(48 hours + 3 days + 1);
        bytes memory s = sign("ml", "creator", vault.executeDigest(id));
        vm.expectRevert(SealVault.Expired.selector);
        vault.execute(id, ML, mlPk, s);
    }

    // 5. precompile switched off
    function test_precompileOff_staysLockedAndSellingStillWorks() public {
        uint256 id = _queue(PULL, creator, 1 ether);
        skip(48 hours);
        bytes memory s = sign("ml", "creator", vault.executeDigest(id));
        vm.etch(PQ.ML_DSA_65, "");
        vm.expectRevert(SealVault.BadSignature.selector);
        vault.execute(id, ML, mlPk, s);
        assertGt(sellAll(buyer), 4.8 ether);
    }

    // 6. stolen PQ key, recovery key to the rescue
    function test_recoveryKey_cancelsAThiefsPull() public {
        uint256 id = _queue(PULL, thief, 1 ether);
        vault.cancel(id, SLH, recoveryPk, sign("slh", "recovery", vault.cancelDigest(id)));
        skip(48 hours);
        bytes memory s = sign("ml", "creator", vault.executeDigest(id));
        vm.expectRevert(SealVault.NotQueued.selector);
        vault.execute(id, ML, mlPk, s);
    }

    function test_recoveryKey_cannotTakeMoney() public {
        bytes memory s = sign("slh", "recovery", vault.queueDigest(PULL, thief, 1 ether));
        vm.expectRevert(SealVault.Unauthorized.selector);
        vault.queue(PULL, thief, 1 ether, SLH, recoveryPk, s);
    }

    function test_recoveryKey_replacesALostKey() public {
        bytes memory next = pk("ml", "next");
        uint256 v = uint256(keccak256(next));
        SealVault.Kind k = SealVault.Kind.RotateKey;
        uint256 id = vault.queue(k, address(0), v, SLH, recoveryPk, sign("slh", "recovery", vault.queueDigest(k, address(0), v)));
        skip(48 hours);
        vault.execute(id, SLH, recoveryPk, sign("slh", "recovery", vault.executeDigest(id)));
        assertEq(vault.keyHash(), keccak256(mlPk), "old key stays until the new one signs");
        vault.acceptKey(next, sign("ml", "next", vault.acceptKeyDigest()));
        assertEq(vault.keyHash(), keccak256(next));
        bytes memory s = sign("ml", "creator", vault.queueDigest(PULL, thief, 1 ether));
        vm.expectRevert(SealVault.BadSignature.selector);
        vault.queue(PULL, thief, 1 ether, ML, mlPk, s);
    }

    // 7. attempts are recorded, honest path works, buyers can leave first
    function test_tryExecute_recordsTheBlock() public {
        uint256 id = _queue(PULL, creator, 1 ether);
        vm.expectEmit(address(vault));
        emit SealVault.AttemptBlocked(thief, id, SealVault.BadSignature.selector);
        vm.prank(thief);
        assertFalse(vault.tryExecute(id, ML, mlPk, new bytes(3309)));
        assertEq(vault.blockedAttempts(), 1);
        assertEq(vault.liquidityWithdrawn(), 0);
    }

    function test_buyersCanSellWhileAPullIsWaiting() public {
        uint256 id = _queue(PULL, creator, vault.reserveOkb());
        assertGt(sellAll(buyer), 4.8 ether);
        skip(48 hours);
        bytes memory s = sign("ml", "creator", vault.executeDigest(id));
        vm.expectRevert(SealVault.BadAction.selector); // nothing left to pull
        vault.execute(id, ML, mlPk, s);
    }

    function test_honestCreator_everySealedAction() public {
        uint256 a = _queue(SealVault.Kind.UnlockDev, creator, 1e18);
        uint256 b = _queue(SealVault.Kind.SetCreatorFee, address(0), 100);
        uint256 c = _queue(SealVault.Kind.SetCreator, thief, 0);
        uint256 d = _queue(SealVault.Kind.ClaimFees, creator, vault.creatorFees());
        skip(48 hours);
        uint256 before = creator.balance;
        _exec(a); _exec(b); _exec(c); _exec(d);
        assertEq(token.balanceOf(creator), 1e18);
        assertEq(vault.creatorFeeBps(), 100);
        assertEq(vault.creator(), thief);
        assertEq(creator.balance - before, 0.025 ether);
    }

    function test_launch_needsAWorkingKey() public {
        SealedFactory.Params memory p = _params();
        bytes memory s = sign("ml", "thief", factory.launchDigest(creator, p));
        vm.prank(creator);
        vm.expectRevert(SealedFactory.BadSignature.selector);
        factory.launch{value: FEE}(p, mlPk, s);
    }
}
