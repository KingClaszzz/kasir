import { fromParams } from "@/lib/bill";
import { evaluate } from "@/lib/check";
import { recentTraders } from "@/lib/coingecko";
import { fail, json } from "@/lib/http";
import { dryRun, findDryRunWallet } from "@/lib/solana";
import { PublicKey } from "@solana/web3.js";

const UNLIMITED = 2n ** 64n; // skip the balance check: only the quote matters here

// Pay this bill with `token` from a real public wallet, simulated against live mainnet state.
// Nothing is signed and no funds move. Lets anyone check the payment path without a wallet.
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const inv = fromParams(url.searchParams);
    const mint = new PublicKey(url.searchParams.get("token") ?? "").toBase58();

    // Price it first, so the stand-in wallet is one that holds enough.
    const [opt] = await evaluate([{ mint, atoms: UNLIMITED, decimals: 0 }], inv.usdcAtoms);
    if (!opt || opt.verdict === "block") throw new Error(opt ? `${opt.symbol}: ${opt.reasons[0]}` : "Token not priced.");
    const need = BigInt(opt.payAtoms);
    const wallet = await findDryRunWallet(mint, (need * 11n) / 10n, await recentTraders(mint));
    if (!wallet) throw new Error(`No public wallet found that holds enough ${opt.symbol} for a dry run.`);

    const r = await dryRun(wallet, mint, inv);
    return json({
      wallet,
      token: { mint, symbol: opt.symbol, decimals: opt.decimals },
      check: opt,
      ok: r.ok,
      error: r.error,
      slot: r.slot,
      unitsConsumed: r.unitsConsumed,
      payerSpent: r.payerSpent.toString(),
      merchantReceived: r.merchantReceived.toString(),
      billUsdcAtoms: inv.usdcAtoms.toString(),
      logTail: r.logTail,
    });
  } catch (e) {
    return fail(e);
  }
}
