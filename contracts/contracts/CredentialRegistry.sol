// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

/// @title CertiChain Credential Registry
/// @notice Tamper-evident registry of academic credentials. Only a hash of each
///         document is stored on-chain; the document itself stays with its holder
///         (and, optionally, as a public metadata JSON on IPFS).
/// @dev    Roles:
///         - DEFAULT_ADMIN_ROLE: university registrar / platform admin. Manages issuers.
///         - ISSUER_ROLE:        departments or offices allowed to issue credentials.
contract CredentialRegistry is AccessControl {
    bytes32 public constant ISSUER_ROLE = keccak256("ISSUER_ROLE");

    /// @dev Upper bound for issueBatch to keep gas per tx predictable.
    uint256 public constant MAX_BATCH = 50;

    enum Status {
        NotFound,
        Valid,
        Revoked
    }

    struct Credential {
        address issuer;
        address recipient;
        uint64 issuedAt;
        uint64 revokedAt;
        string metadataURI;
    }

    /// @notice docHash => credential record
    mapping(bytes32 => Credential) private _credentials;

    /// @notice Human-readable name of every issuer ever registered (kept after removal
    ///         so historic credentials still display who issued them).
    mapping(address => string) public issuerName;

    uint256 public totalIssued;
    uint256 public totalRevoked;

    event IssuerAdded(address indexed issuer, string name);
    event IssuerRemoved(address indexed issuer);
    event CredentialIssued(
        bytes32 indexed docHash,
        address indexed issuer,
        address indexed recipient,
        string metadataURI
    );
    event CredentialRevoked(bytes32 indexed docHash, address indexed revokedBy, string reason);

    error ZeroHash();
    error ZeroAddress();
    error EmptyName();
    error AlreadyIssued(bytes32 docHash);
    error NotIssued(bytes32 docHash);
    error AlreadyRevoked(bytes32 docHash);
    error NotAuthorizedToRevoke(bytes32 docHash, address caller);
    error BatchLengthMismatch();
    error BatchTooLarge(uint256 size);

    constructor(address admin) {
        if (admin == address(0)) revert ZeroAddress();
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    // ------------------------------------------------------------------
    // Issuer management
    // ------------------------------------------------------------------

    function addIssuer(address issuer, string calldata name) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (issuer == address(0)) revert ZeroAddress();
        if (bytes(name).length == 0) revert EmptyName();
        issuerName[issuer] = name;
        _grantRole(ISSUER_ROLE, issuer);
        emit IssuerAdded(issuer, name);
    }

    /// @notice Removing an issuer stops future issuance. Credentials it already issued
    ///         stay valid; verify() reports `issuerActive = false` so verifiers can decide.
    function removeIssuer(address issuer) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _revokeRole(ISSUER_ROLE, issuer);
        emit IssuerRemoved(issuer);
    }

    function isIssuer(address account) external view returns (bool) {
        return hasRole(ISSUER_ROLE, account);
    }

    // ------------------------------------------------------------------
    // Issuing and revoking
    // ------------------------------------------------------------------

    function issue(bytes32 docHash, address recipient, string calldata metadataURI)
        external
        onlyRole(ISSUER_ROLE)
    {
        _issue(docHash, recipient, metadataURI);
    }

    function issueBatch(
        bytes32[] calldata docHashes,
        address[] calldata recipients,
        string[] calldata metadataURIs
    ) external onlyRole(ISSUER_ROLE) {
        uint256 n = docHashes.length;
        if (n != recipients.length || n != metadataURIs.length) revert BatchLengthMismatch();
        if (n == 0 || n > MAX_BATCH) revert BatchTooLarge(n);
        for (uint256 i = 0; i < n; ++i) {
            _issue(docHashes[i], recipients[i], metadataURIs[i]);
        }
    }

    /// @notice Only the original issuer or an admin can revoke. Revocation is permanent.
    function revoke(bytes32 docHash, string calldata reason) external {
        Credential storage c = _credentials[docHash];
        if (c.issuedAt == 0) revert NotIssued(docHash);
        if (c.revokedAt != 0) revert AlreadyRevoked(docHash);
        if (msg.sender != c.issuer && !hasRole(DEFAULT_ADMIN_ROLE, msg.sender)) {
            revert NotAuthorizedToRevoke(docHash, msg.sender);
        }
        c.revokedAt = uint64(block.timestamp);
        unchecked {
            ++totalRevoked;
        }
        emit CredentialRevoked(docHash, msg.sender, reason);
    }

    // ------------------------------------------------------------------
    // Verification (free, read-only)
    // ------------------------------------------------------------------

    function verify(bytes32 docHash)
        external
        view
        returns (
            Status status,
            address issuer,
            string memory issuerDisplayName,
            bool issuerActive,
            address recipient,
            uint64 issuedAt,
            uint64 revokedAt,
            string memory metadataURI
        )
    {
        Credential storage c = _credentials[docHash];
        if (c.issuedAt == 0) {
            return (Status.NotFound, address(0), "", false, address(0), 0, 0, "");
        }
        status = c.revokedAt == 0 ? Status.Valid : Status.Revoked;
        return (
            status,
            c.issuer,
            issuerName[c.issuer],
            hasRole(ISSUER_ROLE, c.issuer),
            c.recipient,
            c.issuedAt,
            c.revokedAt,
            c.metadataURI
        );
    }

    function getCredential(bytes32 docHash) external view returns (Credential memory) {
        return _credentials[docHash];
    }

    // ------------------------------------------------------------------
    // Internal
    // ------------------------------------------------------------------

    function _issue(bytes32 docHash, address recipient, string calldata metadataURI) private {
        if (docHash == bytes32(0)) revert ZeroHash();
        if (recipient == address(0)) revert ZeroAddress();
        if (_credentials[docHash].issuedAt != 0) revert AlreadyIssued(docHash);

        _credentials[docHash] = Credential({
            issuer: msg.sender,
            recipient: recipient,
            issuedAt: uint64(block.timestamp),
            revokedAt: 0,
            metadataURI: metadataURI
        });
        unchecked {
            ++totalIssued;
        }
        emit CredentialIssued(docHash, msg.sender, recipient, metadataURI);
    }
}
