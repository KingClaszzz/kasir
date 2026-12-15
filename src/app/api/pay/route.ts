import { expired, fiat, fromParams, Invoice, toParams } from "@/lib/bill";
import { evaluate, fmt } from "@/lib/check";
import { ACTION_HEADERS, fail, json, origin } from "@/lib/http";
import { buildPayment, holdings, USDC } from "@/lib/solana";
import { PublicKey } from "@solana/web3.js";

// One endpoint, two wallet standards:
//  - Solana Actions (Blinks): GET returns the card, POST returns the transaction.
//  - Solana Pay transaction requests (QR codes): GET returns label + icon, POST the same transaction.

export const OPTIONS = () => new Response(null, { headers: ACTION_HEADERS });

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const inv = fromParams(url.searchParams);
    const base = origin(req);
    const qs = toParams(inv);
    const price = fiat(inv.amount, inv.currency);
    return json({
      type: "action",
      icon: `${base}/api/icon?${new URLSearchParams({ label: inv.label, price })}`,
      label: `Pay ${price}`,
      title: `${inv.label} · ${price}`,
      description: `Pay with any token you hold. Kasir picks the cheapest one that passes its checks against CoinGecko market data, and the shop receives exactly ${fmt(Number(inv.usdcAtoms) / 1e6)} USDC. Data by CoinGecko API.`,
      disabled: expired(inv),
      links: {
        actions: [
          { type: "transaction", label: `Pay ${price}`, href: `${base}/api/pay?${qs}&token=auto` },
          { type: "transaction", label: "Pay with USDC", href: `${base}/api/pay?${qs}&token=${USDC}` },
        ],
      },
    });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request) {
  try {
    const url = new URL(req.url);
    const inv = fromParams(url.searchParams);
    if (expired(inv)) throw new Error("This bill's rate lock has expired. Ask the shop for a new one.");
    const { account } = await req.json();
    const payer = new PublicKey(String(account)).toBase58();
    const { mint, message } = await choose(payer, inv, url.searchParams.get("token") ?? "auto");
    const { tx } = await buildPayment(payer, mint, inv);
    return json({ type: "transaction", transaction: Buffer.from(tx.serialize()).toString("base64"), message });
  } catch (e) {
    return fail(e);
  }
}

async function choose(payer: string, inv: Invoice, token: string) {
  const hold = await holdings(payer);
  const opts = await evaluate(token === "auto" ? hold : hold.filter((h) => h.mint === token), inv.usdcAtoms);
  const best = opts[0];
  if (!best) throw new Error(token === "auto" ? "This wallet holds no tokens Kasir can price." : "This wallet doesn't hold that token.");
  if (best.verdict === "block") throw new Error(`Can't pay with ${best.symbol}: ${best.reasons[0]}`);
  const usdc = fmt(Number(inv.usdcAtoms) / 1e6);
  return {
    mint: best.mint,
    message: best.mint === USDC
      ? `Paying ${usdc} USDC to ${inv.label}.`
      : `Paying ${fmt(best.pay)} ${best.symbol} so the shop gets ${usdc} USDC. ${best.reasons[0]} Data by CoinGecko API.`,
  };
}
