// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {SealVault} from "./SealVault.sol";
import {SealedToken} from "./SealedToken.sol";

/// @title SealBadge - soulbound ERC-721 (ERC-5192), one per launch, held by the creator
/// @notice The artwork reads the vault live: once liquidity is withdrawn, the badge says so.
contract SealBadge {
    string public constant name = "Sealed Badge";
    string public constant symbol = "SEAL";
    address public immutable factory;

    uint256 public totalSupply;
    mapping(uint256 => address) public vaultOf;
    mapping(address => uint256) public balanceOf;
    mapping(uint256 => address) private _owner;

    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Locked(uint256 tokenId);

    error Soulbound();
    error OnlyFactory();
    error NoSuchBadge();

    constructor() {
        factory = msg.sender;
    }

    function mint(address to, address vault) external returns (uint256 id) {
        if (msg.sender != factory) revert OnlyFactory();
        id = ++totalSupply;
        _owner[id] = to;
        balanceOf[to]++;
        vaultOf[id] = vault;
        emit Transfer(address(0), to, id);
        emit Locked(id);
    }

    function ownerOf(uint256 id) public view returns (address o) {
        o = _owner[id];
        if (o == address(0)) revert NoSuchBadge();
    }

    function locked(uint256 id) external view returns (bool) {
        ownerOf(id);
        return true;
    }

    function transferFrom(address, address, uint256) external pure { revert Soulbound(); }
    function safeTransferFrom(address, address, uint256) external pure { revert Soulbound(); }
    function safeTransferFrom(address, address, uint256, bytes calldata) external pure { revert Soulbound(); }
    function approve(address, uint256) external pure { revert Soulbound(); }
    function setApprovalForAll(address, bool) external pure { revert Soulbound(); }
    function getApproved(uint256) external pure returns (address) { return address(0); }
    function isApprovedForAll(address, address) external pure returns (bool) { return false; }

    function supportsInterface(bytes4 i) external pure returns (bool) {
        return i == 0x01ffc9a7 || i == 0x80ac58cd || i == 0x5b5e139f || i == 0xb45a3c0e;
    }

    function tokenURI(uint256 id) external view returns (string memory) {
        ownerOf(id);
        SealVault v = SealVault(vaultOf[id]);
        bool broken = v.liquidityWithdrawn() > 0;
        string memory state = broken ? "LIQUIDITY MOVED" : "SEALED";
        string memory bg = broken ? "#111111" : "#ff3d1f";
        // The token name is creator-supplied, so the artwork shows the address only.
        string memory svg = string.concat(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="', bg,
            '"/><circle cx="300" cy="250" r="150" fill="none" stroke="#fff" stroke-width="26" stroke-dasharray="137 20"/>',
            '<circle cx="300" cy="250" r="86" fill="#fff"/><g fill="#fff" font-family="sans-serif" text-anchor="middle">',
            '<text x="300" y="480" font-size="44" font-weight="700">', state,
            '</text><text x="300" y="530" font-size="19">', _hex(v.token()), "</text></g></svg>"
        );
        return string.concat(
            "data:application/json;base64,",
            _b64(bytes(string.concat(
                '{"name":"Sealed Badge #', _dec(id), '","description":"Soulbound. This launch is controlled by a post-quantum key. Not a safety rating.","image":"data:image/svg+xml;base64,',
                _b64(bytes(svg)), '","attributes":[{"trait_type":"State","value":"', state, '"}]}'
            )))
        );
    }

    function _dec(uint256 v) private pure returns (string memory) {
        if (v == 0) return "0";
        uint256 n;
        for (uint256 t = v; t != 0; t /= 10) n++;
        bytes memory b = new bytes(n);
        for (; v != 0; v /= 10) b[--n] = bytes1(uint8(48 + v % 10));
        return string(b);
    }

    function _hex(address a) private pure returns (string memory) {
        bytes memory b = new bytes(42);
        (b[0], b[1]) = ("0", "x");
        uint160 v = uint160(a);
        for (uint256 i = 41; i > 1; i--) {
            b[i] = bytes16("0123456789abcdef")[v & 15];
            v >>= 4;
        }
        return string(b);
    }

    function _b64(bytes memory d) private pure returns (string memory) {
        bytes memory t = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        bytes memory r = new bytes(4 * ((d.length + 2) / 3));
        uint256 j;
        for (uint256 i; i < d.length; i += 3) {
            uint256 w = uint256(uint8(d[i])) << 16;
            if (i + 1 < d.length) w |= uint256(uint8(d[i + 1])) << 8;
            if (i + 2 < d.length) w |= uint8(d[i + 2]);
            r[j++] = t[(w >> 18) & 63];
            r[j++] = t[(w >> 12) & 63];
            r[j++] = i + 1 < d.length ? t[(w >> 6) & 63] : bytes1("=");
            r[j++] = i + 2 < d.length ? t[w & 63] : bytes1("=");
        }
        return string(r);
    }
}
