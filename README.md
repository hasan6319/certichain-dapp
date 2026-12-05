# CertiChain: Verifiable Academic Credentials

> Blockchain course · Full-Stack dApp Final Project (Team of 6)

CertiChain lets a university **issue tamper-proof diplomas and certificates**. Then **anyone** (an employer, another university, a visa office) can **verify them in seconds** for free, without an account and without contacting the school.

Only a **keccak-256 fingerprint** of each document goes on-chain. The PDF never leaves the holder's computer. Changing even one byte of a forged file changes its fingerprint, so the forgery shows as **Not found**.

| | |
|---|---|
| **Live demo** | `https://<your-team>.vercel.app` ← _fill in after deploying_ |
| **Network** | Ethereum Sepolia testnet |
| **CredentialRegistry** | `0x085F2C06fD09eA54A868ab189c67F055B996001f` · [View on Etherscan](https://sepolia.etherscan.io/address/0x085F2C06fD09eA54A868ab189c67F055B996001f) |
| **Deployment tx** | [0x3752d397…b6ca](https://sepolia.etherscan.io/tx/0x3752d397bcdda08b423f708dfa1915666f8078fbb39db68772badb131e22b6ca) (block 12,276,581) |
| **Admin / first issuer** | `0x3FDf749bD864EF3eC5D0165B269AA1393d847042` (Dept. of Computer Engineering) |
| **Pitch deck** | `docs/PITCH_OUTLINE.md` (slides: link here) |

---

## 1. Why blockchain? (Problem justification)

Several parties that don't trust each other all need to check the same data:

| Party | Needs |
|---|---|
| University offices (issuers) | Issue and, if needed, revoke credentials |
| Students (holders) | Prove their degree to anyone, even if the school's website is down or the school closes |
| Employers / other schools (verifiers) | Instant, free, independent proof that a document is genuine and not revoked |

A central database would make every verifier trust (and contact) the university's server. A public chain gives us a **shared, append-only record that no single party can quietly edit**. That includes the university itself: a revocation is visible and timestamped. Full reasoning: [`docs/PROBLEM_STATEMENT.md`](docs/PROBLEM_STATEMENT.md).

### What goes on-chain vs off-chain

| On-chain (tamper-evident, shared) | Off-chain (private or large) |
|---|---|
| Document hash (`bytes32`) | The diploma PDF itself, kept by the student |
| Issuer address, recipient wallet, timestamps | Student name, grades, ID numbers (never published) |
| Issuer allow-list (access rules) | Optional non-personal metadata JSON on **IPFS** (title, program, date) |
| Revocation status + reason | UI state, search/index (built from events in the browser) |

---

## 2. Architecture

```mermaid
flowchart TB
  subgraph L1["Layer 1 · Client"]
    UI["Next.js 14 frontend<br/>Verify · Issue · Admin · Activity"]
    W["MetaMask / WalletConnect"]
  end
  subgraph L2["Layer 2 · Bridge"]
    WG["wagmi + viem<br/>(reads, writes, event watching)"]
    H["Browser keccak-256 hashing<br/>(file never uploaded)"]
    API["/api/ipfs (server route)"]
    IPFS[("IPFS via Pinata<br/>non-personal metadata")]
  end
  subgraph L3["Layer 3 · Protocol (Sepolia)"]
    C["CredentialRegistry.sol<br/>OpenZeppelin AccessControl"]
    EV[["Events: CredentialIssued, CredentialRevoked,<br/>IssuerAdded, IssuerRemoved"]]
  end
  UI --> H --> WG
  UI <--> W
  W -->|signed tx| C
  WG -->|eth_call verify()| C
  C --> EV -->|getLogs + watch| WG --> UI
  UI --> API --> IPFS
```

**Roles in the contract**

| Role | Who | Can |
|---|---|---|
| `DEFAULT_ADMIN_ROLE` | Registrar / platform admin | Add or remove issuers, revoke any credential |
| `ISSUER_ROLE` | Department or office wallets | Issue credentials, revoke **their own** credentials |
| anyone | Students, employers | `verify(hash)`, which is a free read call |

---

## 3. Repository layout

```
certichain/
├── contracts/                 Hardhat project (Layer 3)
│   ├── contracts/CredentialRegistry.sol
│   ├── test/CredentialRegistry.test.js   23 tests, 100% line coverage
│   └── scripts/deploy.js, seed-local.js
├── frontend/                  Next.js app (Layers 1 + 2)
│   └── src/
│       ├── app/               pages: / (verify), /issue, /admin, /activity, api/ipfs
│       ├── components/        Header, ConnectButton, shared UI
│       ├── contracts/         ABI + deployments.json (written by deploy.js)
│       └── lib/               wagmi config, hooks (useRegistry, useTx, useRegistryEvents)
├── docs/                      problem statement, team roles, pitch outline, sample files
└── .github/workflows/ci.yml   runs contract tests + frontend build on every push
```

---

## 4. Local setup (5 minutes)

**Requirements:** Node.js 18 or 20+, Git, and MetaMask in your browser.

```bash
git clone https://github.com/<org>/<repo>.git certichain && cd certichain

# 1) contracts
cd contracts
npm install
npm test                 # 23 passing
npm run node             # terminal A: local chain at http://127.0.0.1:8545

# terminal B
npm run deploy:local     # deploys + writes frontend/src/contracts/deployments.json
npm run seed:local       # adds a demo issuer and 2 sample credentials (docs/sample-credentials/)

# 2) frontend
cd ../frontend
npm install
cp .env.example .env.local
# set NEXT_PUBLIC_DEFAULT_CHAIN_ID=31337 for local testing
npm run dev              # http://localhost:3000
```

**MetaMask for local testing:** add the network `http://127.0.0.1:8545` with chain ID `31337`. Then import Hardhat **account #1** (the demo issuer) using the private key that `npm run node` prints. These are public test keys, so never use them on a real network. Then:

1. **Verify:** drop `docs/sample-credentials/valid-diploma.txt`. You should see ✓ Authentic. Edit one character and drop it again. You should see ✕ Not found.
2. **Issue:** connect as account #1, drop any file, enter a recipient address, and click Issue.
3. **Activity:** watch the event appear live.
4. **Admin:** import account #0 to add or remove issuers.

---

## 5. Deploying to Sepolia

1. Create a **test-only** MetaMask account and fund it from a Sepolia faucet. Google Cloud, Alchemy and Infura all run faucets.
2. Get an RPC URL from Alchemy or Infura.
3. Deploy:
   ```bash
   cd contracts
   cp .env.example .env    # fill SEPOLIA_RPC_URL, DEPLOYER_PRIVATE_KEY, optional INITIAL_ISSUER
   npm run deploy:sepolia
   npx hardhat verify --network sepolia <ADDRESS> <ADMIN_ADDRESS>   # optional, needs ETHERSCAN_API_KEY
   ```
   This adds the Sepolia entry to `frontend/src/contracts/deployments.json`. **Commit that file.**
4. Deploy the frontend on **Vercel**: import the repo, set **Root Directory = `frontend`**, and add these env vars:
   - `NEXT_PUBLIC_DEFAULT_CHAIN_ID=11155111`
   - `NEXT_PUBLIC_SEPOLIA_RPC_URL=<alchemy/infura url>` (recommended: public RPCs rate-limit event queries)
   - `NEXT_PUBLIC_WC_PROJECT_ID=<from cloud.reown.com>` (optional, enables WalletConnect / mobile wallets)
   - `PINATA_JWT=<pinata api jwt>` (optional, enables IPFS metadata)
5. Paste the contract address and the Vercel URL into the table at the top of this README.

> ⚠️ Never commit `.env` files or a private key that holds real funds. Both `.gitignore` files already exclude them.

---

## 6. Smart contract reference

| Function | Access | Notes |
|---|---|---|
| `addIssuer(address, string name)` | admin | Emits `IssuerAdded` |
| `removeIssuer(address)` | admin | Stops future issuance. Past credentials stay valid but `verify` reports `issuerActive=false` |
| `issue(bytes32 hash, address recipient, string uri)` | issuer | Each hash can be issued **once ever**, even after revocation |
| `issueBatch(bytes32[], address[], string[])` | issuer | 1–50 items, **atomic**: one bad entry reverts the whole batch |
| `revoke(bytes32 hash, string reason)` | original issuer or admin | Permanent, emits `CredentialRevoked` |
| `verify(bytes32 hash)` | anyone (view) | Returns status, issuer, issuer name, issuerActive, recipient, issuedAt, revokedAt, uri |

Custom errors: `AlreadyIssued`, `NotIssued`, `AlreadyRevoked`, `NotAuthorizedToRevoke`, `ZeroHash`, `ZeroAddress`, `EmptyName`, `BatchLengthMismatch`, `BatchTooLarge`. The frontend turns each one into a readable message.

### Security considerations

- **Access control** uses audited OpenZeppelin `AccessControl` (v5). There is no custom auth code.
- **No funds held**, so there is no reentrancy or withdrawal attack surface. The contract has no `payable` functions.
- **Overwrite protection:** an existing hash can never be re-issued or reassigned, including by another issuer.
- **Scoped revocation:** issuer A cannot revoke issuer B's credentials. Only the original issuer or the admin can.
- **Privacy:** only hashes are stored. A hash of a unique PDF cannot be reversed to its content. IPFS metadata is limited to non-personal fields, and the UI warns about this.
- **Bounded loops:** `issueBatch` is capped at 50 items to keep gas predictable.
- **Known limitations / future work:** a single admin key is a central point of failure. Production should use a multisig (e.g. Safe) as admin. Very low-entropy documents (e.g. a 1-line text file) could be brute-forced from their hash. Real PDFs are fine. Possible extensions: a W3C Verifiable Credentials JSON format and a soulbound NFT view for holders.

### Testing

```bash
cd contracts
npm test          # unit + integration tests
npm run coverage  # 100% statements / functions / lines
npm run gas       # gas report
```

The tests cover role checks, every custom error, duplicate and overwrite attempts, batch atomicity, revocation permissions, issuer removal edge cases, and an integration test showing that a 1-byte change to a file produces "not found".

---

## 7. Team

| Member | Role | Main areas |
|---|---|---|
| _Name 1_ | Smart Contract Lead | `CredentialRegistry.sol` – roles, issue/revoke |
| _Name 2_ | Smart Contract Lead | batch issuing, gas optimisation, deploy scripts |
| _Name 3_ | Frontend & Web3 Engineer | wallet connection, Verify page, hashing |
| _Name 4_ | Frontend & Web3 Engineer | Issue/Admin pages, transaction UX, event indexing |
| _Name 5_ | Testing & Security Lead | test suite, coverage, security review, Sepolia deploy |
| _Name 6_ | Architecture & Docs Lead | IPFS route, README, diagrams, pitch deck |

Detailed task split and commit plan: [`docs/TEAM_ROLES.md`](docs/TEAM_ROLES.md).

## License

MIT
