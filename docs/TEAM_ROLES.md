# Team Roles, Ownership & Commit Plan

The brief requires **all 6 members to have verifiable Git commit history**. Below, every person owns real files and has a list of commits to make themselves. Each member should push from **their own GitHub account**.

> Tip: create the repo, push only the skeleton (`README.md`, `.gitignore`, the folder structure), then have each member add their part through their own branch and pull request. Reviewing each other's PRs also shows up on GitHub.

| # | Role (from lecture) | Owner | Owns these files | Suggested commits |
|---|---|---|---|---|
| 1 | Smart Contract Lead | _Name_ | `contracts/contracts/CredentialRegistry.sol` (roles, `issue`, `revoke`, `verify`) | "Add CredentialRegistry with AccessControl roles", "Add revoke with issuer/admin permission", "Add verify view + custom errors" |
| 2 | Smart Contract Lead | _Name_ | `issueBatch`, `MAX_BATCH`, `hardhat.config.js`, `scripts/deploy.js`, `scripts/seed-local.js` | "Add atomic issueBatch with size cap", "Enable optimizer, add deploy script writing ABI to frontend", "Add local seed script" |
| 3 | Frontend & Web3 Engineer | _Name_ | `src/lib/wagmi.ts`, `components/ConnectButton.tsx`, `components/Header.tsx`, `app/page.tsx` (Verify), `lib/utils.ts#hashFile` | "Set up wagmi/viem with MetaMask + WalletConnect", "Add network switch", "Build Verify page with in-browser hashing + share link" |
| 4 | Frontend & Web3 Engineer | _Name_ | `app/issue/page.tsx`, `app/admin/page.tsx`, `app/activity/page.tsx`, `lib/useTx.ts`, `lib/useRegistryEvents.ts` | "Issuer console: issue + revoke flows", "Admin issuer management", "Event indexing + live activity feed" |
| 5 | Testing & Security Lead | _Name_ | `contracts/test/*`, `.github/workflows/ci.yml`, Sepolia deployment + Etherscan verification | "Add role + issuing tests", "Add revocation/batch edge-case tests", "Add CI", "Deploy to Sepolia and verify on Etherscan" |
| 6 | Architecture & Docs Lead | _Name_ | `app/api/ipfs/route.ts`, `README.md`, `docs/*`, `globals.css`, pitch deck | "Add Pinata IPFS metadata route", "Write README with architecture diagram + setup", "Add problem statement", "Add pitch deck" |

## Four-week milestone plan (from the lecture)

| Week | Milestone | Done when | Main owners |
|---|---|---|---|
| 1 | **Problem statement** | `docs/PROBLEM_STATEMENT.md` submitted; repo created; everyone has cloned it | 6, all |
| 2 | **Smart contracts** | Contract complete; `npm test` passes; coverage ≥ 95% | 1, 2, 5 |
| 3 | **Frontend & testnet** | Contract on Sepolia; frontend on Vercel; wallet flows work end-to-end | 3, 4, 5 |
| 4 | **GitHub & Demo Day** | README finished with addresses + live link; pitch rehearsed (10 min) | 6, all |

## Grading rubric mapping (from the lecture)

| Criterion | Weight | Where we score it |
|---|---|---|
| Smart contract & security | 35% | OpenZeppelin roles, custom errors, overwrite/revoke protections, 23 tests, 100% line coverage, CI |
| Full-stack UX & integration | 25% | Wallet connect + network switch, readable error messages, tx states, live event feed, shareable verify links |
| Blockchain justification | 20% | Problem statement §5, README "Why blockchain?" + on/off-chain table |
| GitHub & live pitch | 20% | Reproducible README, deployed demo, commits from all 6 members, pitch outline |
