import { usdcHistory } from "@/lib/coingecko";
import { fail, json } from "@/lib/http";

// USDC priced in a local currency, for the dashboard's rate chart and the landing receipt.
export async function GET(req: Request) {
  try {
    const p = new URL(req.url).searchParams;
    const cur = (p.get("cur") ?? "idr").toLowerCase();
    const days = Math.min(Math.max(Number(p.get("days")) || 7, 1), 90);
    const prices = await usdcHistory(cur, days);
    return json({ currency: cur, days, prices });
  } catch (e) {
    return fail(e);
  }
}
