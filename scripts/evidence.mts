// Reproducible proof: pays one Rupiah bill with several tokens as mainnet simulations and prints a markdown table.
// Run: npx tsx --env-file=.env.local scripts/evidence.mts   (needs COINGECKO_API_KEY; moves no funds)
import { Keypair } from "@solana/web3.js";
import { createInvoice } from "../src/lib/bill";
import { evaluate } from "../src/lib/check";
import { recentTraders } from "../src/lib/coingecko";
import { dryRun, findDryRunWallet, holdings } from "../src/lib/solana";

const TOKENS = {
  BONK: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
  JUP: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
  WIF: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
};
const AMOUNT = 25_000; // Rp

const merchant = Keypair.generate().publicKey.toBase58(); // fresh: its USDC account does not exist yet
const inv = await createInvoice(merchant, AMOUNT, "idr", "1x Nasi goreng");
console.log(`Bill: Rp ${AMOUNT.toLocaleString("id-ID")} at 1 USDC = Rp ${inv.rate}, shop must receive ${Number(inv.usdcAtoms) / 1e6} USDC`);
console.log(`Shop wallet (fresh): ${merchant}\n`);
console.log("| Token | Customer pays | Cost vs CoinGecko price | Pool liquidity | Verdict | Shop receives | Simulation | Slot |");
console.log("| --- | --- | --- | --- | --- | --- | --- | --- |");

for (const [sym, mint] of Object.entries(TOKENS)) {
  try {
    const [opt] = await evaluate([{ mint, atoms: 2n ** 64n, decimals: 0 }], inv.usdcAtoms);
    const payer = await findDryRunWallet(mint, (BigInt(opt.payAtoms) * 11n) / 10n, await recentTraders(mint));
    if (!payer) { console.log(`| ${sym} | no public holder found |`); continue; }
    const r = await dryRun(payer, mint, inv);
    const got = Number(r.merchantReceived) / 1e6;
    console.log(`| ${sym} | ${opt.pay.toLocaleString("en-US", { maximumFractionDigits: 6 })} ${opt.symbol} | ${opt.overPct >= 0 ? "+" : ""}${opt.overPct.toFixed(2)}% | $${Math.round(opt.liquidityUsd).toLocaleString("en-US")} | ${opt.verdict} | ${got.toFixed(6)} USDC | ${r.ok ? "success" : r.error} | ${r.slot} |`);
  } catch (e) {
    console.log(`| ${sym} | error: ${(e as Error).message} |`);
  }
}

// The checks on a real wallet: what Kasir would offer and refuse, with reasons.
const WALLET = "MfDuWeqSHEqTFVYZ7LoexgAK9dxk7cy4DFJWjWMGVWa"; // a public mainnet wallet holding many tokens
const t0 = Date.now();
const opts = await evaluate(await holdings(WALLET), inv.usdcAtoms);
const count = (v: string) => opts.filter((o) => o.verdict === v).length;
console.log(`\nWallet ${WALLET}: ${opts.length} tokens checked in ${((Date.now() - t0) / 1000).toFixed(1)}s. Good ${count("ok")}, caution ${count("warn")}, refused ${count("block")}.\n`);
console.log("| Token | Verdict | Reason |");
console.log("| --- | --- | --- |");
for (const o of opts) console.log(`| ${o.symbol} | ${o.verdict} | ${o.reasons[0]} |`);
