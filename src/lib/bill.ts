import { Keypair, PublicKey } from "@solana/web3.js";
import { usdcIn } from "./coingecko";
import type { Bill } from "./solana";
export { fiat } from "./format";

// A bill lives entirely in its URL: no database, nothing to leak.
export type Invoice = Bill & { amount: number; currency: string; rate: number; created: number };

const LOCK_MS = 30 * 60_000; // the CoinGecko rate is held for 30 minutes

export async function createInvoice(merchant: string, amount: number, currency: string, label: string): Promise<Invoice> {
  new PublicKey(merchant); // throws on a bad address
  if (!(amount > 0) || amount > 1e12) throw new Error("Amount must be a positive number.");
  const rate = await usdcIn(currency);
  const usdcAtoms = BigInt(Math.round((amount / rate) * 1e6));
  if (usdcAtoms < 10_000n) throw new Error("The bill must be worth at least 0.01 USDC.");
  if (usdcAtoms > 10_000_000_000n) throw new Error("Kasir caps a bill at 10,000 USDC.");
  return {
    merchant, amount, currency: currency.toLowerCase(), label: label.trim().slice(0, 60) || "Payment",
    rate, usdcAtoms, reference: Keypair.generate().publicKey.toBase58(), created: Date.now(),
  };
}

export function toParams(i: Invoice): string {
  return new URLSearchParams({
    to: i.merchant, amount: String(i.amount), cur: i.currency, label: i.label,
    usdc: i.usdcAtoms.toString(), rate: String(i.rate), ref: i.reference, t: String(i.created),
  }).toString();
}

export function fromParams(p: URLSearchParams): Invoice {
  const get = (k: string) => {
    const v = p.get(k);
    if (!v) throw new Error(`Bill is missing "${k}".`);
    return v;
  };
  const inv: Invoice = {
    merchant: get("to"), amount: Number(get("amount")), currency: get("cur"), label: get("label").slice(0, 60),
    usdcAtoms: BigInt(get("usdc")), rate: Number(get("rate")), reference: get("ref"), created: Number(get("t")),
  };
  new PublicKey(inv.merchant);
  new PublicKey(inv.reference);
  if (inv.usdcAtoms <= 0n || inv.usdcAtoms > 10_000_000_000n) throw new Error("Bad bill amount.");
  return inv;
}

export const expired = (i: Invoice) => Date.now() - i.created > LOCK_MS;
