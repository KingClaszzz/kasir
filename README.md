# Kasir

A register for small shops in Indonesia. The shop prices in Rupiah, the customer pays with any Solana token they hold, and the shop receives the exact bill in USDC.

Live: https://kasir-three-weld.vercel.app

Built for the Long Tail hackathon (CoinGecko API × Superteam), Consumer Apps track.

![Kasir landing page](docs/landing.png)

## Why

A warung that wants to take crypto has two bad options today. Ask for USDC, and most customers don't have it. Accept whatever token they hold, and the shop ends up holding BONK at the end of the day.

Kasir removes both. The customer scans a QR and pays from whatever is in their wallet. One transaction swaps it on Jupiter and delivers exactly the billed USDC to the shop. Before the customer signs, Kasir checks the swap against CoinGecko market data and refuses tokens where the swap would cost too much or the market is too thin.

## Evidence

Everything below was produced against Solana mainnet on 15 December 2026 and can be reproduced with the commands shown. I had no mainnet balance for this project, so no payment here was actually sent. Instead, Kasir builds the exact transaction a customer would sign and asks a mainnet RPC node to execute it with `simulateTransaction`, using the live state of the chain at that slot. The signer is a real wallet that traded the token minutes earlier, picked from CoinGecko's recent pool trades and confirmed to hold enough of it. If the simulation succeeds, the same transaction signed by that wallet would have succeeded too.

### 1. One bill, paid with three different tokens, lands as the same exact USDC

A Rp 25,000 bill, locked at CoinGecko's rate of 1 USDC = Rp 18,410.56, so the shop is owed 1.357916 USDC. The shop wallet is brand new, so the transaction also has to create its USDC account on the way.

| Token | Customer pays | Cost vs CoinGecko price | Pool liquidity | Verdict | Shop receives | Simulation | Slot |
| --- | --- | --- | --- | --- | --- | --- | --- |
| BONK | 769,623.28 BONK | +0.10% | $1,250,920 | ok | 1.357916 USDC | success | 481728248 |
| JUP | 7.494975 JUP | +0.39% | $3,059,342 | ok | 1.357916 USDC | success | 481728250 |
| WIF | 13.219815 WIF | +0.15% | $2,186,933 | ok | 1.357916 USDC | success | 481728252 |

What this shows:

- **The shop is paid to the last unit.** Whatever the customer spends, the swap is quoted as ExactOut, so the shop's balance rises by exactly 1,357,916 USDC base units in every case. No rounding, no slippage on the shop's side.
- **The customer is not overcharged.** Kasir values what the customer gives up at CoinGecko's market price and compares it with the bill. Here the extra cost was between 0.10% and 0.39%, which is the swap fee and route spread, well under the 1% caution and 3% refusal limits.
- **It works for a shop that has never used crypto.** The shop wallet had no USDC account. The same transaction created it, so the shop does not need to prepare anything before the first sale.
- **Each payment is labelled and traceable.** The transaction carries a memo with the items ("Kasir: 1x Nasi goreng") and a unique reference key, which is how the register later spots the payment on chain and stamps the bill paid.

Reproduce it (needs a CoinGecko Demo key in `.env.local`, moves no funds):

```bash
npx tsx --env-file=.env.local scripts/evidence.mts
```

Each run uses a fresh shop wallet and the current slot, so amounts move a little with the market; the shop's USDC amount always matches the bill.

### 2. The checks on a real wallet: what gets offered, what gets refused

The same bill, checked against a public mainnet wallet (`MfDuWeq…GVWa`) that holds 2,622 token accounts, most of them airdrops. Kasir priced the first 90 of them (SOL and USDC first) through CoinGecko in three calls and returned twelve options in 1.3 seconds (with CoinGecko responses already cached; a cold run against the public Solana RPC takes a few seconds more).

| Token | Verdict | Reason shown to the customer |
| --- | --- | --- |
| SOL | ok | At CoinGecko's market price. |
| USDC | ok | Sent as is. No swap. |
| AVA | ok | 0.10% over CoinGecko's market price. |
| TRUMP | ok | 0.22% over CoinGecko's market price. |
| W | ok | 0.39% over CoinGecko's market price. |
| USDT | ok | 0.40% over CoinGecko's market price. |
| RENDER | ok | 0.40% over CoinGecko's market price. |
| AgUc…sT5q | refused | No CoinGecko price, so the swap can't be checked. |
| CiJ9…pump | refused | No CoinGecko price, so the swap can't be checked. |
| 2KUq…ZEDE | refused | No CoinGecko price, so the swap can't be checked. |
| FpAm…ADBg | refused | No CoinGecko price, so the swap can't be checked. |
| PBTC | refused | You hold 6.5 PBTC, the bill needs 18.23. |

In plain terms: the customer only ever sees choices that are fairly priced and that they can actually afford. Unknown tokens are not guessed at; they are refused with a one-line reason. The same check runs on the live pay page for any wallet, read only, with no connection needed.

### 3. On the live site

- Landing page: press "Pay it with BONK" (or JUP, WIF) to run the same mainnet simulation on a fresh bill, with the result printed on the receipt.
- Register: charge any amount, then open "Dry run this bill on mainnet" under the QR.
- Pay page: paste any Solana address into "preview any wallet" to see the checks above for that wallet.
- The machine-readable endpoints answer directly: `/actions.json` (Blink rules), `/api/pay?…` (Solana Pay and Actions), `/api/options?…&wallet=…` (the checks as JSON).

### What is staged, plainly

- No real payment was made. All payment evidence is mainnet simulation, as described above.
- The screenshots use real mainnet data but an example shop name and menu.
- Kasir has no users yet. Nothing in this README claims otherwise.

## What it does

**For the shop** (`/app`)

- Register: tap products or type an amount, charge, and show the QR. The bill locks the CoinGecko USDC rate for 30 minutes.
- Prices can be in any of 12 currencies (IDR, USD, EUR, SGD, MYR, PHP, THB, VND, INR, NGN, GBP, JPY). Rupiah is the default.
- When the payment lands on chain, the bill is stamped "LUNAS" (paid) and the register chimes and reads the amount out loud ("Pembayaran diterima, 51000 rupiah"), like the payment speakers at Indonesian counters. It can be turned off.
- A paid bill prints as an 80 mm receipt with the shop name.
- Tapping the wallet chip shows what the shop wallet holds, valued at CoinGecko prices in the shop's currency. It stays closed by default, since the register screen faces customers.
- Every bill also has a Blink link and a plain pay link to send over chat.
- Sales: read from the shop's USDC account on chain, not from a database. Each sale shows what the customer paid with, the Rupiah value at the time of sale, and what that USDC is worth now. Exports to CSV.
- Bills, products and settings stay in the browser. There is no account and no server-side storage. Kasir never holds funds or keys. A backup file moves the register to another device.
- Installs to a phone or tablet home screen and opens straight into the register.
- The shop pastes the address of a wallet it already uses; the private key never leaves that wallet. Setup also offers a demo address for trying things. Its key is never kept, so the register shows a warning that real payments to it would be lost.

**For the customer** (`/pay`)

- Connect any Wallet Standard wallet, or scan the QR from Phantom, Solflare or Backpack.
- Kasir lists every token in the wallet with what the bill would cost in it, how that compares to CoinGecko's market price, the token's liquidity, and a verdict: Good, Caution or Refused.
- One signature. The shop gets the exact USDC; the customer never sees a swap screen.

| Register | Charging |
| --- | --- |
| ![Register with a cart](docs/register.png) | ![Bill with QR and locked rate](docs/charge.png) |

![Pay page: every token in a wallet, checked against CoinGecko](docs/pay.png)

## How CoinGecko API is used

All calls go through the server (`src/lib/coingecko.ts`), with the key in an environment variable. The UI shows "Data by CoinGecko API" wherever this data appears.

| Endpoint | Used for |
| --- | --- |
| `/simple/price?ids=usd-coin&vs_currencies=idr` | The Rupiah to USDC rate locked into every bill. |
| `/coins/usd-coin/market_chart` | The rate chart in Sales, and the Rupiah value of each past sale at the time it happened. |
| `/onchain/networks/solana/tokens/multi/{addresses}` | Price, liquidity and decimals for every token in the payer's wallet, 30 per call. This drives the checks below. |
| `/onchain/networks/solana/tokens/{address}/pools` | Finds a token's main pool for the dry run. |
| `/onchain/networks/solana/pools/{pool}/trades` | Recent traders of a token; one of them becomes the simulated payer in a dry run. |

The checks run on every token before the customer signs (`src/lib/check.ts`):

- Refused if the swap costs more than 3% over CoinGecko's market price, Caution above 1%.
- Refused if the token's pools hold under $10,000 of liquidity, Caution under $100,000.
- Refused if the swap moves the price by more than 2%.
- Refused if CoinGecko has no price for the token, because then nobody can tell whether the swap is fair.

## How Solana is used

- **One transaction per payment** (`src/lib/solana.ts`). A Jupiter `ExactOut` quote for the billed USDC amount, with Jupiter's swap instructions writing straight into the shop's USDC account. The same v0 transaction creates that account if it doesn't exist, adds a Memo with the item names, and carries a Solana Pay style reference key so the payment can be found later. Paying in USDC skips the swap and uses `transferChecked`.
- **Solana Pay transaction requests.** The QR encodes `solana:<url>` pointing at `/api/pay`. A wallet fetches the bill, then the transaction for its own address.
- **Solana Actions (Blinks).** The same `/api/pay` endpoint answers as an Action, with `actions.json` at the root, so a bill shared on X or in chat renders as a pay card.
- **Payment status.** `/api/status` looks up the reference key with `getSignaturesForAddress` and confirms the shop's USDC balance went up by the bill amount.
- **Ledger from chain.** `/api/ledger` reads the shop's USDC token account history and parses each transaction for the amount, memo and the token the customer spent.
- **Dry run.** `simulateTransaction` against mainnet with `sigVerify: false`, reading back the shop's USDC account to show what it would receive.

## Run it

Needs Node 20 or later and a free CoinGecko Demo API key from https://www.coingecko.com/en/api.

```bash
npm install
cp .env.example .env.local   # then put your key in COINGECKO_API_KEY
npm run dev
```

Open http://localhost:3000, then "Open the register" and paste any Solana address as the shop wallet.

| Variable | |
| --- | --- |
| `COINGECKO_API_KEY` | Required. Demo or Pro key. |
| `COINGECKO_PLAN` | `demo` (default) or `pro`. |
| `SOLANA_RPC` | Optional. The public mainnet RPC works but rate limits the Sales tab; a free Helius or Triton key helps. |
| `PUBLIC_URL` | Optional. The public base URL, used in QR codes and Blink links. |

Command-line checks, both read only:

```bash
npx tsx --env-file=.env.local scripts/evidence.mts      # the tables in Evidence
npx tsx scripts/dryrun-smoke.mts                         # one BONK payment, no CoinGecko key needed
```

## Limits

- Bills are capped at 10,000 USDC and must be at least 0.01.
- A wallet with thousands of airdropped tokens only has its first 90 checked, SOL and USDC first.
- Shop data lives in one browser unless you download a backup. Sales are on chain either way.
- Changing the currency does not convert product prices; they stay as typed.
- The spoken amount uses the browser's voices. Without an Indonesian voice installed, it reads in the default voice.
- Wallets have to support Solana Pay transaction requests or Actions; Phantom, Solflare and Backpack do.

## Stack

Next.js 16, React 19, TypeScript, `@solana/web3.js`, `@solana/spl-token`, Solana wallet adapter, Jupiter Swap API, CoinGecko API.

