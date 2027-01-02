# Sealed

**Money only moves when a post-quantum key says so.**

Sealed is a token launchpad on X Layer. Liquidity, the dev allocation, fees and key changes are controlled by an ML-DSA-65 key that X Layer verifies natively. Every use of that key is announced in public first, and buyers can always sell.

Entry for X Layer × Pump.fun: Post-Quantum Season.

| | |
|---|---|
| Website | https://sealed.diaguren.xyz |
| SealedFactory (X Layer mainnet, 196) | [`0x35C1dAdBeabe449a64823449dacAe148374eCe26`](https://www.okx.com/web3/explorer/xlayer/address/0x35C1dAdBeabe449a64823449dacAe148374eCe26) ([deployment tx](https://www.okx.com/web3/explorer/xlayer/tx/0xcb47d67c965c930335b130451ced5dac80beb3fe8a9429d2c376a41b55486c88)) |
| Demo video | [Watch, 1:56](https://youtu.be/bJLaNTiMHc4) |
| X | [@DiagurenDev](https://x.com/DiagurenDev) |

## The problem
Most launches rest on one wallet key. If it is stolen, leaked or misused, the liquidity and team tokens go with it, and buyers find out last.

## What is different
- **The creator's wallet has no power.** The vault never checks who sent a transaction. Only a post-quantum signature counts, once to announce and again to run.
- **Buyers can leave first.** Selling has no pause switch and stays open while an action waits.
- **Actions expire.** A ready action must run within 3 days, so nobody can queue once and strike months later.
- **Two kinds of maths.** The main key is ML-DSA-65 (lattices). An optional SLH-DSA recovery key (hashes) can cancel a thief's action or replace a lost key, but can never take money.
- **Fails closed.** If the precompile were switched off, the vault stays locked and selling still works.
- **Anyone can attack it.** `tryExecute` records failed attempts onchain.

Sealed is not a safety rating. A creator with the right key can still move liquidity after the notice period.

## Team
Diaguren Labs (RC 9187158, Nigeria). Oladokun Olumide, lead developer.

## Users and business model
Creators who want buyers to trust a launch, traders who check before buying, and AI agents that do both over an API. Revenue is a launch fee plus 0.5% of each trade. Creators earn 0 to 1%. Fees are fixed in the contract, which has no owner.

## How post-quantum is used
| Precompile | Address | Input |
|---|---|---|
| ML-DSA-65 (FIPS 204) | `0x786c617965720000000000000000000000000100` | `pk(1952) ‖ sig(3309) ‖ digest(32)` |
| SLH-DSA-SHA2-128s (FIPS 205) | `0x786c617965720000000000000000000000000101` | `pk(32) ‖ digest(32) ‖ sig(7856)` |

Source: `pqc/js/README.md` in [okx/xlayer-sdk](https://github.com/okx/xlayer-sdk/tree/main/pqc/js), OKX's official SDK, which is linked from the [X Layer post-quantum page](https://web3.okx.com/explorer/x-layer/evm/post-quantum). The SDK is not on npm, so a copy is in `vendor/xlayer-pqc` (MIT or Apache-2.0).

- **Launch:** the new key must sign before anything is locked to it, so a broken key cannot brick a launch.
- **Vault:** queue, execute, cancel and accept-key each need their own signature. Every message includes the chain, the vault address and a counter, which stops replay.
- **Badge (SBT):** a soulbound ERC-721 whose artwork changes for good if liquidity is moved.
- **Keys:** made in the browser, saved as an encrypted file (PBKDF2 and AES-256-GCM), never uploaded. The site rebuilds each message itself and does not trust an RPC server to choose what gets signed.
- **OKX Wallet upgrade:** the vault accepts a signed message from any sender, so upgraded OKX Wallet accounts work with no contract change.

## Contracts
| File | Job |
|---|---|
| `SealedFactory` | Launches token, vault and badge in one transaction. No owner, no settings. |
| `SealVault` | Bonding-curve sale, holds OKB and dev tokens, runs sealed actions. |
| `SealedToken` | Fixed supply, no mint, no pause, no blocklist. |
| `SealBadge` | Soulbound badge. |
| `PQ` | Calls the two precompiles. |

## Transactions
- [Factory deployment](https://www.okx.com/web3/explorer/xlayer/tx/0xcb47d67c965c930335b130451ced5dac80beb3fe8a9429d2c376a41b55486c88), 2 January 2027

## Verify it yourself
1. **The chain:** open `/verify` and press "Ask the chain". It checks good and broken signatures on both precompiles. Read only.
2. **The tests:** install [Foundry](https://getfoundry.sh) and Node 20.19+, then:
   ```sh
   npm install
   npm run test:contracts
   ```
   There are 33 tests, plus a gas report. The 21 attack-lab tests use real signatures. Foundry does not have X Layer's precompiles, so at those addresses the tests call OKX's SDK instead.
3. **A live vault:** open any token page and press "Try to break in". Your attempt fails and appears onchain as `AttemptBlocked`.

## Run it
```sh
npm install
cp .env.example .env.local   # public values only
npm run dev
```
`npm run sync` rebuilds the contracts and refreshes the ABIs and test results shown on the site.

Full browser test (needs Foundry and Chrome; edit the Chrome path in `e2e/run.mjs`): start `anvil --chain-id 196`, then `node e2e/chain.mjs`, build and start the site with `NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8546` and `NEXT_PUBLIC_FACTORY=0x5FbDB2315678afecb367f032d93F642f64180aa3`, then `node e2e/run.mjs`.

## Deploying
Contracts are deployed from a browser wallet at `/deploy`, which shows the exact cost first. No private key is used in a terminal or stored in a file. The live address is the default in `lib/chain.ts`; `NEXT_PUBLIC_FACTORY` overrides it.

## Agents
See [`/agents.md`](public/agents.md) and [`/llms.txt`](public/llms.txt).

## Built during the event
All of it: contracts, tests, site, app and agent API. Third-party code: forge-std, the OKX SDK, and the npm packages in `package.json`.

## Known limits
No outside audit yet. A creator can still buy from other wallets. Losing both keys locks the vault for good. The blocked-attempts counter counts tries, not separate attackers.

## Licence
MIT
