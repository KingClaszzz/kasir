import { fromParams } from "@/lib/bill";
import { fail, json } from "@/lib/http";
import { findPayment } from "@/lib/solana";

export async function GET(req: Request) {
  try {
    const inv = fromParams(new URL(req.url).searchParams);
    const p = await findPayment(inv);
    return json(p ? { paid: true, signature: p.signature, received: Number(p.received) / 1e6, blockTime: p.blockTime } : { paid: false });
  } catch (e) {
    return fail(e);
  }
}
