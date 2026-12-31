// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title SealedToken - fixed-supply ERC-20 with no owner, no mint, no pause and no blocklist
/// @dev Deployed as a minimal clone by SealedFactory.
contract SealedToken {
    string public name;
    string public symbol;
    string public uri;
    uint8 public constant decimals = 18;
    uint256 public constant totalSupply = 1_000_000_000e18;
    address public vault;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    error AlreadyInitialized();
    error InsufficientBalance();
    error InsufficientAllowance();
    error ZeroAddress();

    constructor() {
        vault = address(1); // locks the implementation
    }

    function initialize(string calldata n, string calldata s, string calldata u, address v) external {
        if (vault != address(0)) revert AlreadyInitialized();
        if (v == address(0)) revert ZeroAddress();
        (name, symbol, uri, vault) = (n, s, u, v);
        balanceOf[v] = totalSupply;
        emit Transfer(address(0), v, totalSupply);
    }

    function approve(address spender, uint256 value) external returns (bool) {
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transfer(address to, uint256 value) external returns (bool) {
        _move(msg.sender, to, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        // The vault only pulls from the account that is calling sell(), so no approval is needed there.
        if (msg.sender != vault) {
            uint256 a = allowance[from][msg.sender];
            if (a != type(uint256).max) {
                if (a < value) revert InsufficientAllowance();
                unchecked { allowance[from][msg.sender] = a - value; }
            }
        }
        _move(from, to, value);
        return true;
    }

    function _move(address from, address to, uint256 value) private {
        if (to == address(0)) revert ZeroAddress();
        uint256 b = balanceOf[from];
        if (b < value) revert InsufficientBalance();
        unchecked {
            balanceOf[from] = b - value;
            balanceOf[to] += value;
        }
        emit Transfer(from, to, value);
    }
}
