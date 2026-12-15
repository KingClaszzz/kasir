# Kasir

A register for small shops in Indonesia. The shop prices in Rupiah, the customer pays with any Solana token they hold, and the shop receives the exact bill in USDC.

Built for the Long Tail hackathon (CoinGecko API × Superteam), Consumer Apps track.

![Kasir landing page](docs/landing.png)

## Why

A warung that wants to take crypto has two bad options today. Ask for USDC, and most customers don't have it. Accept whatever token they hold, and the shop ends up holding BONK at the end of the day.

Kasir removes both. The customer scans a QR and pays from whatever is in their wallet. One transaction swaps it on Jupiter and delivers exactly the billed USDC to the shop. Before the customer signs, Kasir checks the swap against CoinGecko market data and refuses tokens where the swap would cost too much or the market is too thin.

## Proof, without spending a cent

I have no mainnet balance to spend on demos, so every payment can be dry run: Kasir builds the real payment transaction and runs it through Solana mainnet's `simulateTransaction`, signed as a real wallet that recently traded the token (found through CoinGecko's pool trades). Nothing is sent, and the result is what mainnet would do.

Output of `scripts/dryrun-smoke.mts`, run on 15 Dec 2026 at slot 481673565, paying a 1.50 USDC bill with BONK to a brand new shop wallet:

```
quote inAmount 84511412003            (845,114.12 BONK)
ok: true
merchantReceived: 1500000n            (exactly 1.500000 USDC)
payerSpent: 84511412003n
Program log: Memo (len 16): "Kasir: Kopi susu"
```

The live site has the same dry run on the landing page and in the register, so you can try it on any bill.

To be clear about what is staged: the dry runs and the screenshots below use real mainnet state and real wallets, but no payment in them was actually sent. Kasir has no users yet.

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

Smoke test of a dry-run payment from the command line:

```bash
npx tsx --env-file=.env.local scripts/dryrun-smoke.mts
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

