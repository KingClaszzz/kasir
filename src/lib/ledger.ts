import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { ParsedTransactionWithMeta, PublicKey } from "@solana/web3.js";
import { connection, USDC, WSOL } from "./solana";

export type Sale = {
  signature: string;
  time: number | null;
  label: string | null; // the bill's item, when the payment came through Kasir
  usdc: number;
  payer: string;
  paidWith: { mint: string; amount: number } | null;
};

const MEMO_PROGRAMS = new Set(["MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr", "Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo"]);

const cache = new Map<string, { at: number; data: Sale[] }>();

// Every recent USDC payment into `merchant`, read straight from the chain. No database.
export async function sales(merchant: string, limit = 20): Promise<Sale[]> {
  const hit = cache.get(merchant);
  if (hit && Date.now() - hit.at < 30_000) return hit.data;
  const data = await read(merchant, limit);
  cache.set(merchant, { at: Date.now(), data });
  return data;
}

async function read(merchant: string, limit: number): Promise<Sale[]> {
  const owner = new PublicKey(merchant);
  const ata = getAssociatedTokenAddressSync(new PublicKey(USDC), owner, true);
  const sigs = (await connection.getSignaturesForAddress(ata, { limit })).filter((s) => !s.err);

  const txs: (ParsedTransactionWithMeta | null)[] = [];
  // shortcut: one at a time with a pause, to stay under the public RPC's rate limit; set SOLANA_RPC to go faster.
  const pause = process.env.SOLANA_RPC ? 0 : 120;
  for (const s of sigs) {
    txs.push(await connection.getParsedTransaction(s.signature, { maxSupportedTransactionVersion: 0 }));
    if (pause) await new Promise((r) => setTimeout(r, pause));
  }

  return txs.flatMap((tx, i) => {
    const sale = tx && parse(tx, merchant);
    return sale ? [{ ...sale, signature: sigs[i].signature, time: sigs[i].blockTime ?? null }] : [];
  });
}

function parse(tx: ParsedTransactionWithMeta, merchant: string): Omit<Sale, "signature" | "time"> | null {
  const meta = tx.meta;
  if (!meta) return null;
  const bal = (list: typeof meta.postTokenBalances, who: string, mint: string) =>
    Number(list?.find((b) => b.owner === who && b.mint === mint)?.uiTokenAmount.uiAmountString ?? 0);

  const usdc = bal(meta.postTokenBalances, merchant, USDC) - bal(meta.preTokenBalances, merchant, USDC);
  if (usdc <= 0) return null;

  const keys = tx.transaction.message.accountKeys;
  const payer = keys[0].pubkey.toBase58();

  let memo: string | null = null;
  for (const ix of tx.transaction.message.instructions) {
    if (MEMO_PROGRAMS.has(ix.programId.toBase58()) && "parsed" in ix && typeof ix.parsed === "string") memo = ix.parsed;
  }
  const label = memo?.startsWith("Kasir: ") ? memo.slice(7) : null;

  // What the payer gave up: the token whose balance fell the most, else SOL beyond the fee.
  let paidWith: Sale["paidWith"] = null;
  const mints = new Set([...(meta.preTokenBalances ?? []), ...(meta.postTokenBalances ?? [])].filter((b) => b.owner === payer).map((b) => b.mint));
  for (const mint of mints) {
    const spent = bal(meta.preTokenBalances, payer, mint) - bal(meta.postTokenBalances, payer, mint);
    if (spent > 0 && (!paidWith || mint === USDC || spent > paidWith.amount)) paidWith = { mint, amount: spent };
  }
  if (!paidWith) {
    const sol = (meta.preBalances[0] - meta.postBalances[0] - meta.fee) / 1e9;
    if (sol > 0.0001) paidWith = { mint: WSOL, amount: sol };
  }
  return { label, usdc, payer, paidWith };
}
