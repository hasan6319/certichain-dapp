# Problem Statement: CertiChain

_Week 1 deliverable · Full-Stack dApp Final Project_

## 1. The problem

Fake degrees and certificates are a real, global problem. Today, a company checking a graduate's diploma usually has to:

1. email or call the university registrar,
2. wait days (sometimes weeks), and often pay a fee,
3. trust that the registrar's database hasn't been altered, and that the school still exists.

Students face the opposite problem. Their proof of education depends on a single institution's server and office hours. International students applying abroad feel this most.

## 2. Target users

| User | Pain today | What CertiChain gives them |
|---|---|---|
| **Issuers**: university departments and the registrar office | Repetitive verification requests, and paper or PDF forgeries | Issue once on-chain and never answer a "is this real?" email again |
| **Holders**: students and graduates | Depend on the school to vouch for them every time | A verification link they control that works 24/7, forever |
| **Verifiers**: employers, other universities, scholarship and visa offices | Slow, costly, manual checks that are easy to fool | Drop the PDF and get an instant ✓ / ✕ for free, with no account |

## 3. Narrow scope (what we build)

A **credential registry** that stores document hashes, issuer permissions, and revocation status. Nothing else.

**In scope:** add/remove issuers · issue (single and batch) · revoke with reason · free public verification by file or hash · live activity feed from events · optional non-personal IPFS metadata.

**Out of scope (deliberately):** student records, grades, enrollment, payments, or anything else a university already runs well in a normal database. The lecture called a "decentralized university system replacing all campus administration" **too broad**, and that is exactly what we avoid.

## 4. On-chain data model

```solidity
struct Credential {
    address issuer;       // department wallet that issued it
    address recipient;    // student's wallet
    uint64  issuedAt;     // block timestamp
    uint64  revokedAt;    // 0 = not revoked
    string  metadataURI;  // optional ipfs:// link to non-personal JSON
}
mapping(bytes32 docHash => Credential) credentials;
mapping(address issuer  => string name) issuerName;
// Roles: DEFAULT_ADMIN_ROLE (registrar), ISSUER_ROLE (departments)
```

Events (`CredentialIssued`, `CredentialRevoked`, `IssuerAdded`, `IssuerRemoved`) are the public audit log. The frontend rebuilds its history view from them, so no backend database is needed.

## 5. Why decentralization matters here

The lecture's test question was: _"What critical data must multiple independent parties verify?"_

- **Multiple independent parties:** issuers, holders and verifiers belong to different organisations, often in different countries, and none of them should have to trust another's server.
- **Tamper evidence:** once a hash is recorded, nobody (not even the university admin) can silently change who issued it, to whom, or when. Revocations are public and timestamped instead of being quiet database edits.
- **Availability and permanence:** verification keeps working if the school's website is down, and even if the institution closes.
- **No middleman cost:** verification is a free `view` call. Only issuers pay a small gas fee.

### Why not just a database + digital signatures?

Signatures prove who signed, but verifiers would still need a trusted, always-online place to check **revocation** and the current **list of authorised issuers**. The blockchain is that shared, neutral place. Everything that doesn't need this guarantee (the PDF, personal data, UI state) stays off-chain.

## 6. Success criteria for the demo

1. Admin adds a department as an issuer, live on Sepolia.
2. The department issues a diploma PDF to a student wallet.
3. A "verifier" drops the real PDF and gets ✓ Authentic, then drops an edited copy and gets ✕ Not found.
4. The department revokes a credential, and verification immediately shows Revoked with the reason.
5. The activity feed updates live from contract events.
