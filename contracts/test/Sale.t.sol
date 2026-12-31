// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "./Base.sol";

contract Trader {
    SealVault v;
    bool public reentered;
    constructor(SealVault v_) payable { v = v_; }
    function go() external { v.buy{value: 1 ether}(0, block.timestamp); v.sell(1e24, 0, block.timestamp); }
    receive() external payable { try v.sell(1e24, 0, block.timestamp) { reentered = true; } catch {} }
}

contract SaleTest is Base {
    function setUp() public {
        _setUp(false);
        _launch(_params(), 0);
    }

    function test_launch_state() public view {
        assertEq(token.balanceOf(address(vault)), token.totalSupply());
        assertEq(vault.devAllocation(), 100_000_000e18);
        assertEq(factory.badge().ownerOf(1), creator);
        assertEq(treasury.balance, FEE);
        assertEq(factory.vaultOfToken(address(token)), address(vault));
    }

    function test_firstBuy_isSealedNotPaidOut() public {
        _launch(_params(), 1 ether);
        assertEq(token.balanceOf(creator), 0);
        assertGt(vault.devAllocation(), 100_000_000e18);
    }

    function test_launch_rejectsBadParams() public {
        bytes memory k = new bytes(1952);
        bytes memory s = new bytes(3309);
        SealedFactory.Params memory p = _params();
        p.devBps = 2001;
        vm.expectRevert(SealedFactory.BadParams.selector);
        factory.launch{value: FEE}(p, k, s);
        p.devBps = 0;
        p.delay = 6 hours - 1;
        vm.expectRevert(SealedFactory.BadParams.selector);
        factory.launch{value: FEE}(p, k, s);
        p.delay = 6 hours;
        vm.expectRevert(SealedFactory.FeeTooLow.selector);
        factory.launch{value: FEE - 1}(p, k, s);
    }

    function test_slippageAndDeadline() public {
        uint256 q = vault.quoteBuy(1 ether);
        vm.expectRevert(SealVault.Slippage.selector);
        vault.buy{value: 1 ether}(q + 1, block.timestamp);
        vm.expectRevert(SealVault.DeadlinePassed.selector);
        vault.buy{value: 1 ether}(0, block.timestamp - 1);
    }

    function test_reentrancy_blocked() public {
        Trader t = new Trader{value: 2 ether}(vault);
        t.go();
        assertFalse(t.reentered());
    }

    function test_initializersAreLocked() public {
        SealVault.Init memory i;
        vm.expectRevert(SealVault.AlreadyInitialized.selector);
        vault.initialize(i);
        SealVault impl = SealVault(factory.vaultImpl());
        vm.expectRevert(SealVault.AlreadyInitialized.selector);
        impl.initialize(i);
        vm.expectRevert(SealedToken.AlreadyInitialized.selector);
        token.initialize("a", "b", "c", thief);
    }

    function test_badge_isSoulbound() public {
        SealBadge b = factory.badge();
        vm.startPrank(creator);
        vm.expectRevert(SealBadge.Soulbound.selector);
        b.transferFrom(creator, thief, 1);
        vm.expectRevert(SealBadge.Soulbound.selector);
        b.approve(thief, 1);
        vm.expectRevert(SealBadge.OnlyFactory.selector);
        b.mint(thief, address(vault));
        assertTrue(b.locked(1));
        assertGt(bytes(b.tokenURI(1)).length, 500);
    }

    function test_sweep_onlyPaysTreasury() public {
        buy(buyer, 10 ether);
        uint256 before = treasury.balance;
        vm.prank(thief);
        vault.sweepPlatformFees();
        assertEq(treasury.balance - before, 0.05 ether);
    }

    function testFuzz_roundTrip_neverProfits(uint96 a) public {
        uint256 amount = bound(a, 1e9, 500 ether);
        buy(buyer, amount);
        assertLe(sellAll(buyer), amount);
    }

    function testFuzz_everyoneCanExit(uint96 a, uint96 b, bool order) public {
        address two = makeAddr("two");
        vm.deal(two, 1000 ether);
        buy(buyer, bound(a, 1e9, 500 ether));
        buy(two, bound(b, 1e9, 500 ether));
        sellAll(order ? buyer : two);
        sellAll(order ? two : buyer);
        assertGe(address(vault).balance, vault.creatorFees() + vault.platformFees());
    }
}

contract Handler is Base {
    constructor(SealVault v, SealedToken t) { (vault, token) = (v, t); vm.deal(buyer, 1e6 ether); vm.deal(thief, 1e6 ether); }
    function doBuy(uint256 who, uint256 amt) external { buy(who % 2 == 0 ? buyer : thief, bound(amt, 1e9, 50 ether)); }
    function doSell(uint256 who, uint256 pct) external {
        address w = who % 2 == 0 ? buyer : thief;
        uint256 n = token.balanceOf(w) * bound(pct, 1, 100) / 100;
        if (n < 1e18) return;
        vm.prank(w);
        vault.sell(n, 0, block.timestamp);
    }
    function doSweep() external { vault.sweepPlatformFees(); }
}

contract InvariantTest is Base {
    function setUp() public {
        _setUp(false);
        _launch(_params(), 1 ether);
        targetContract(address(new Handler(vault, token)));
    }

    function invariant_okbIsFullyAccounted() public view {
        assertEq(address(vault).balance, vault.reserveOkb() + vault.creatorFees() + vault.platformFees());
    }

    function invariant_tokensAreFullyAccounted() public view {
        assertEq(token.balanceOf(address(vault)), vault.reserveToken() + vault.devAllocation());
    }
}
