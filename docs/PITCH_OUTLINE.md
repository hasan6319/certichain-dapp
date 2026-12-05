# 10-Minute Pitch Outline: CertiChain

The lecture asked for three parts: **problem justification → live demo walkthrough → architecture review**. Suggested timing and speakers:

| Time | Slide / segment | Speaker | Key points |
|---|---|---|---|
| 0:00–0:45 | **1. Title + hook** | Docs Lead | "How long does it take to check whether a diploma is real? Days, if you're lucky. With CertiChain it takes 3 seconds." |
| 0:45–2:00 | **2. The problem** | Docs Lead | Fake degrees, slow registrar checks, and students depending on one school server. Introduce the three users: issuer, holder, verifier. |
| 2:00–3:00 | **3. Why blockchain (and why only a little of it)** | Contract Lead 1 | Several independent parties need the same tamper-evident record. Show the on-chain vs off-chain table: only the hash goes on-chain, never the PDF or personal data. Mention that we rejected the "decentralise the whole university" idea as too broad. |
| 3:00–7:00 | **4. LIVE DEMO (Sepolia)** | Frontend Eng. 1 drives, Frontend Eng. 2 narrates | ① Admin adds a department as issuer → ② department issues `diploma.pdf` to a student wallet (show MetaMask + Etherscan tx) → ③ verifier drops the real PDF: ✓ Authentic → ④ drops an edited PDF: ✕ Not found → ⑤ revoke with reason: verify now shows Revoked → ⑥ Activity feed updated live |
| 7:00–8:30 | **5. Architecture** | Contract Lead 2 | Show the 3-layer diagram (Next.js + wallet → wagmi/viem + IPFS → Solidity on Sepolia). Walk through roles (admin / issuer / anyone). Explain that events drive the UI history, so there is no backend database. |
| 8:30–9:30 | **6. Security & testing** | Testing & Security Lead | OpenZeppelin AccessControl, no funds held, overwrite + scoped-revoke protection, batch cap. 23 tests, 100% line coverage, CI on every push. Honest limits: single admin key → multisig in production. |
| 9:30–10:00 | **7. Wrap-up + team** | Docs Lead | Repo link, live URL, contract address. Each member's role. "Questions?" |

## Demo checklist (do this the day before)

- [ ] Two browser profiles: **Admin** (account #0) and **Issuer** (department wallet), both with Sepolia ETH
- [ ] `diploma.pdf` and `diploma-EDITED.pdf` (one character changed) on the desktop
- [ ] Contract already has 2–3 credentials, so the Activity page isn't empty
- [ ] Backup: screen recording of the full demo, in case the Wi-Fi or RPC fails
- [ ] Etherscan tab open on the contract address

## Likely questions

- **"Why not a normal database with signatures?"** Verifiers would still need a trusted, always-online source for revocation and the list of valid issuers. The chain is that shared, neutral source.
- **"What about privacy / GDPR?"** Only a hash goes on-chain, and the hash of a unique PDF cannot be reversed. The IPFS metadata holds no personal data.
- **"What if the admin key is stolen?"** In production the admin would be a multisig (Safe). Issuers can be removed instantly, and revocation stays available.
- **"Gas cost?"** Issuing is one storage write (roughly 100–130k gas). Verifying is free. `issueBatch` makes graduation-day issuance cheap.
