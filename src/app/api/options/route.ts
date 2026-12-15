import { fromParams } from "@/lib/bill";
import { evaluate } from "@/lib/check";
import { fail, json } from "@/lib/http";
import { holdings } from "@/lib/solana";
import { PublicKey } from "@solana/web3.js";

// Every token in a wallet, priced for this bill and checked against CoinGecko.
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const inv = fromParams(url.searchParams);
    const wallet = new PublicKey(url.searchParams.get("wallet") ?? "").toBase58();
    const options = await evaluate(await holdings(wallet), inv.usdcAtoms);
    return json({ wallet, options });
  } catch (e) {
    return fail(e);
  }
}
