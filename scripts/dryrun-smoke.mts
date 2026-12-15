// Smoke test: dry-run paying a 1.50 USDC bill with BONK from a real public wallet. Moves no funds.
// Trader list comes from GeckoTerminal's public API here, so it runs without a CoinGecko key.
import { Keypair } from "@solana/web3.js";
import { dryRun, findDryRunWallet, quoteExactOut } from "../src/lib/solana";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const G = "https://api.geckoterminal.com/api/v2/networks/solana";
const merchant = Keypair.generate().publicKey.toBase58(); // fresh wallet: its USDC account doesn't exist yet
const bill = { merchant, usdcAtoms: 1_500_000n, reference: Keypair.generate().publicKey.toBase58(), label: "Kopi susu" };

const q = await quoteExactOut(BONK, bill.usdcAtoms);
console.log("quote inAmount", q.inAmount, "impact", q.priceImpactPct);
const pool = (await (await fetch(`${G}/tokens/${BONK}/pools`)).json()).data[0].attributes.address;
const trades = (await (await fetch(`${G}/pools/${pool}/trades`)).json()).data;
const traders = [...new Set<string>(trades.map((t: any) => t.attributes.tx_from_address))];
console.log("traders", traders.length);
const wallet = await findDryRunWallet(BONK, (BigInt(q.inAmount) * 11n) / 10n, traders);
console.log("dry-run wallet", wallet);
if (wallet) console.log(await dryRun(wallet, BONK, bill));
