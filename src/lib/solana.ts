import {
  AddressLookupTableAccount,
  ComputeBudgetProgram,
  Connection,
  PublicKey,
  SystemProgram,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";

export const RPC = process.env.SOLANA_RPC || "https://api.mainnet-beta.solana.com";
export const connection = new Connection(RPC, "confirmed");

export const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const WSOL = "So11111111111111111111111111111111111111112";
const USDC_PK = new PublicKey(USDC);
const MEMO = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
const TOKEN_PROGRAM = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const TOKEN_2022 = new PublicKey("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");

const JUP = "https://lite-api.jup.ag/swap/v1";

export type Quote = {
  inputMint: string;
  inAmount: string;
  outAmount: string;
  priceImpactPct: string;
  routePlan: { swapInfo: { label: string } }[];
  [k: string]: unknown;
};

// Quote for paying exactly `usdcAtoms` USDC out of `inputMint`.
export async function quoteExactOut(inputMint: string, usdcAtoms: bigint): Promise<Quote> {
  const url = `${JUP}/quote?inputMint=${inputMint}&outputMint=${USDC}&amount=${usdcAtoms}&swapMode=ExactOut&slippageBps=100`;
  const res = await fetch(url);
  const body = await res.json();
  if (!res.ok || body.error) throw new Error(body.error || `Jupiter quote failed (${res.status})`);
  return body as Quote;
}

type JupIx = { programId: string; accounts: { pubkey: string; isSigner: boolean; isWritable: boolean }[]; data: string };

function toIx(ix: JupIx): TransactionInstruction {
  return new TransactionInstruction({
    programId: new PublicKey(ix.programId),
    keys: ix.accounts.map((a) => ({ pubkey: new PublicKey(a.pubkey), isSigner: a.isSigner, isWritable: a.isWritable })),
    data: Buffer.from(ix.data, "base64"),
  });
}

export type Bill = { merchant: string; usdcAtoms: bigint; reference: string; label: string };

// One unsigned transaction: payer spends `inputMint`, merchant receives exactly the bill in USDC.
export async function buildPayment(payer: string, inputMint: string, bill: Bill, quote?: Quote) {
  const payerPk = new PublicKey(payer);
  const merchantPk = new PublicKey(bill.merchant);
  const reference = new PublicKey(bill.reference);
  const merchantAta = getAssociatedTokenAddressSync(USDC_PK, merchantPk, true);

  const ixs: TransactionInstruction[] = [];
  let alts: AddressLookupTableAccount[] = [];

  // Merchant's USDC account may not exist yet; the payer covers its rent if so.
  ixs.push(createAssociatedTokenAccountIdempotentInstruction(payerPk, merchantAta, merchantPk, USDC_PK));

  if (inputMint === USDC) {
    ixs.unshift(ComputeBudgetProgram.setComputeUnitLimit({ units: 80_000 }));
    const payerAta = getAssociatedTokenAddressSync(USDC_PK, payerPk, true);
    ixs.push(createTransferCheckedInstruction(payerAta, USDC_PK, merchantAta, payerPk, bill.usdcAtoms, 6));
  } else {
    const q = quote ?? (await quoteExactOut(inputMint, bill.usdcAtoms));
    const res = await fetch(`${JUP}/swap-instructions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        quoteResponse: q,
        userPublicKey: payer,
        wrapAndUnwrapSol: true,
        destinationTokenAccount: merchantAta.toBase58(),
        dynamicComputeUnitLimit: true,
      }),
    });
    const j = await res.json();
    if (!res.ok || j.error) throw new Error(j.error || `Jupiter swap build failed (${res.status})`);
    ixs.unshift(...(j.computeBudgetInstructions as JupIx[]).map(toIx));
    ixs.push(...(j.setupInstructions as JupIx[]).map(toIx), toIx(j.swapInstruction));
    if (j.cleanupInstruction) ixs.push(toIx(j.cleanupInstruction));
    alts = await loadAlts(j.addressLookupTableAddresses as string[]);
  }

  // Solana Pay style reference: a 0-lamport transfer that carries the invoice key, so the
  // merchant page can find this payment with getSignaturesForAddress(reference).
  const tag = SystemProgram.transfer({ fromPubkey: payerPk, toPubkey: merchantPk, lamports: 0 });
  tag.keys.push({ pubkey: reference, isSigner: false, isWritable: false });
  ixs.push(tag);
  ixs.push(new TransactionInstruction({ programId: MEMO, keys: [{ pubkey: payerPk, isSigner: true, isWritable: false }], data: Buffer.from(`Kasir: ${bill.label}`.slice(0, 120)) }));

  const { blockhash } = await connection.getLatestBlockhash();
  const msg = new TransactionMessage({ payerKey: payerPk, recentBlockhash: blockhash, instructions: ixs }).compileToV0Message(alts);
  return { tx: new VersionedTransaction(msg), merchantAta };
}

async function loadAlts(keys: string[]): Promise<AddressLookupTableAccount[]> {
  if (!keys?.length) return [];
  const infos = await connection.getMultipleAccountsInfo(keys.map((k) => new PublicKey(k)));
  return infos.flatMap((info, i) =>
    info ? [new AddressLookupTableAccount({ key: new PublicKey(keys[i]), state: AddressLookupTableAccount.deserialize(info.data) })] : [],
  );
}

export type Holding = { mint: string; atoms: bigint; decimals: number };

// SOL (minus a fee reserve) and every SPL / Token-2022 balance above zero.
export async function holdings(owner: string): Promise<Holding[]> {
  const pk = new PublicKey(owner);
  const [lamports, a, b] = await Promise.all([
    connection.getBalance(pk),
    connection.getParsedTokenAccountsByOwner(pk, { programId: TOKEN_PROGRAM }),
    connection.getParsedTokenAccountsByOwner(pk, { programId: TOKEN_2022 }),
  ]);
  const out: Holding[] = [];
  const spendableSol = BigInt(lamports) - 10_000_000n; // keep 0.01 SOL for fees and rent
  if (spendableSol > 0n) out.push({ mint: WSOL, atoms: spendableSol, decimals: 9 });
  for (const { account } of [...a.value, ...b.value]) {
    const t = account.data.parsed.info;
    const atoms = BigInt(t.tokenAmount.amount);
    if (atoms > 0n && t.mint !== WSOL) out.push({ mint: t.mint, atoms, decimals: t.tokenAmount.decimals });
  }
  return out;
}

// From `candidates` (recent traders, per CoinGecko), the first ordinary wallet that holds enough
// of `mint` and some SOL for fees. Used only to dry-run a payment.
export async function findDryRunWallet(mint: string, needAtoms: bigint, candidates: string[]): Promise<string | null> {
  const owners = candidates.slice(0, 40).map((c) => new PublicKey(c));
  const mintPk = new PublicKey(mint);
  const atas = owners.map((o) => getAssociatedTokenAddressSync(mintPk, o, true));
  const [ownerInfos, ataInfos] = await Promise.all([connection.getMultipleAccountsInfo(owners), connection.getMultipleAccountsInfo(atas)]);
  for (let i = 0; i < owners.length; i++) {
    const o = ownerInfos[i];
    const a = ataInfos[i];
    if (o && a && o.owner.equals(SystemProgram.programId) && o.lamports > 20_000_000 && a.data.readBigUInt64LE(64) >= needAtoms) {
      return owners[i].toBase58();
    }
  }
  return null;
}

// Runs the exact payment transaction on mainnet state without a signature and reports
// how much the payer would spend and the merchant would receive. Moves no funds.
export async function dryRun(payer: string, inputMint: string, bill: Bill) {
  const { tx, merchantAta } = await buildPayment(payer, inputMint, bill);
  const payerAta = getAssociatedTokenAddressSync(new PublicKey(inputMint), new PublicKey(payer), true);
  const before = await Promise.all([tokenAtoms(merchantAta), tokenAtoms(payerAta)]);
  const sim = await connection.simulateTransaction(tx, {
    sigVerify: false,
    replaceRecentBlockhash: true,
    accounts: { encoding: "base64", addresses: [merchantAta.toBase58(), payerAta.toBase58()] },
  });
  const after = (sim.value.accounts ?? []).map((a) => (a ? Buffer.from(a.data[0], "base64").readBigUInt64LE(64) : 0n));
  return {
    ok: !sim.value.err,
    error: sim.value.err ? JSON.stringify(sim.value.err) : null,
    unitsConsumed: sim.value.unitsConsumed ?? null,
    merchantReceived: (after[0] ?? 0n) - before[0],
    payerSpent: before[1] - (after[1] ?? 0n),
    logTail: (sim.value.logs ?? []).slice(-4),
    slot: sim.context.slot,
  };
}

async function tokenAtoms(ata: PublicKey): Promise<bigint> {
  const info = await connection.getAccountInfo(ata);
  return info ? info.data.readBigUInt64LE(64) : 0n;
}

// Find a confirmed payment for this invoice and check the merchant really got the USDC.
export async function findPayment(bill: Bill) {
  const sigs = await connection.getSignaturesForAddress(new PublicKey(bill.reference), { limit: 5 });
  for (const s of sigs) {
    if (s.err) continue;
    const tx = await connection.getParsedTransaction(s.signature, { maxSupportedTransactionVersion: 0, commitment: "confirmed" });
    if (!tx?.meta) continue;
    const pick = (list: typeof tx.meta.postTokenBalances) =>
      BigInt(list?.find((b) => b.owner === bill.merchant && b.mint === USDC)?.uiTokenAmount.amount ?? "0");
    const got = pick(tx.meta.postTokenBalances) - pick(tx.meta.preTokenBalances);
    if (got >= bill.usdcAtoms) return { signature: s.signature, received: got, blockTime: s.blockTime ?? null };
  }
  return null;
}
