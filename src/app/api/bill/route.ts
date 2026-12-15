import { createInvoice, toParams } from "@/lib/bill";
import { fail, json, origin } from "@/lib/http";

export async function POST(req: Request) {
  try {
    const b = await req.json();
    const inv = await createInvoice(String(b.merchant ?? "").trim(), Number(b.amount), String(b.currency ?? "idr"), String(b.label ?? ""));
    const qs = toParams(inv);
    const base = origin(req);
    return json({
      params: qs,
      usdc: Number(inv.usdcAtoms) / 1e6,
      rate: inv.rate,
      billUrl: `${base}/bill?${qs}`,
      payUrl: `${base}/pay?${qs}`,
      actionUrl: `${base}/api/pay?${qs}`,
    });
  } catch (e) {
    return fail(e);
  }
}
