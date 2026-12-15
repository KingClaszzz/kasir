import { markets, rateAt, usdcHistory, usdcIn } from "@/lib/coingecko";
import { fail, json } from "@/lib/http";
import { sales } from "@/lib/ledger";
import { PublicKey } from "@solana/web3.js";

// A shop's sales from the chain, each valued in its currency at the time of sale and now.
export async function GET(req: Request) {
  try {
    const p = new URL(req.url).searchParams;
    const wallet = new PublicKey(p.get("wallet") ?? "").toBase58();
    const cur = (p.get("cur") ?? "idr").toLowerCase();
    const [list, history, now] = await Promise.all([sales(wallet), usdcHistory(cur, 90), usdcIn(cur)]);
    const mints = [...new Set(list.flatMap((s) => (s.paidWith ? [s.paidWith.mint] : [])))];
    const mkt = mints.length ? await markets(mints) : new Map();

    return json({
      wallet,
      currency: cur,
      rateNow: now,
      sales: list.map((s) => {
        const rate = s.time ? rateAt(history, s.time * 1000) : null;
        return {
          ...s,
          paidWith: s.paidWith && { ...s.paidWith, symbol: mkt.get(s.paidWith.mint)?.symbol ?? null },
          rateAtSale: rate,
          fiatAtSale: rate ? s.usdc * rate : null,
          fiatNow: s.usdc * now,
        };
      }),
    });
  } catch (e) {
    return fail(e);
  }
}
