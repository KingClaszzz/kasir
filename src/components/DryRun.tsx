"use client";

import { num, short, usdcFmt } from "@/lib/format";
import { useState } from "react";

export const DRY_TOKENS = [
  { symbol: "BONK", mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" },
  { symbol: "JUP", mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
  { symbol: "WIF", mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm" },
];

export type DryResult = {
  wallet: string; ok: boolean; error: string | null; slot: number; unitsConsumed: number | null;
  payerSpent: string; merchantReceived: string; billUsdcAtoms: string;
  token: { symbol: string; decimals: number };
  check: { overPct: number; liquidityUsd: number; route: string[]; reasons: string[] };
};

// Pays a bill from a real wallet that just traded the token, simulated on mainnet. No funds move.
// `getQs` returns the bill to pay; the landing page makes a fresh sample bill there.
export default function DryRun({ getQs, onResult }: { getQs: () => Promise<string>; onResult?: (r: DryResult | null) => void }) {
  const [token, setToken] = useState(DRY_TOKENS[0]);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<DryResult | null>(null);
  const [error, setError] = useState("");

  async function run() {
    setBusy(true);
    setError("");
    setRes(null);
    onResult?.(null);
    try {
      const r = await fetch(`/api/dryrun?${await getQs()}&token=${token.mint}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.message);
      setRes(j);
      onResult?.(j);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const exact = res?.ok && res.merchantReceived === res.billUsdcAtoms;

  return (
    <div className="panel" aria-live="polite">
      <div className="row-actions">
        <div className="seg" role="group" aria-label="Token to pay with">
          {DRY_TOKENS.map((t) => (
            <button key={t.mint} type="button" aria-pressed={t.mint === token.mint} onClick={() => setToken(t)}>{t.symbol}</button>
          ))}
        </div>
        <button className="btn" onClick={run} disabled={busy}>{busy ? "Simulating on mainnet…" : `Pay it with ${token.symbol}`}</button>
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      {busy && <div style={{ display: "grid", gap: "var(--space-sm)" }}>{[0, 1, 2, 3, 4].map((i) => <div key={i} className="skel" />)}</div>}
      {!busy && !res && !error && (
        <p className="muted">The payer is a real wallet that just traded {token.symbol}, found in CoinGecko&apos;s pool trades. Nothing is signed.</p>
      )}
      {res && (
        <dl className="facts">
          <dt>Result</dt>
          <dd className={res.ok ? "ok" : "err"}>{res.ok ? (exact ? "Shop gets the exact bill" : "Succeeded") : `Failed: ${res.error}`}</dd>
          <dt>Payer</dt>
          <dd><a href={`https://solscan.io/account/${res.wallet}`}>{short(res.wallet)}</a>, a real wallet</dd>
          <dt>Payer spends</dt>
          <dd>{num(Number(res.payerSpent) / 10 ** res.token.decimals)} {res.token.symbol}</dd>
          <dt>Shop receives</dt>
          <dd>{usdcFmt(Number(res.merchantReceived) / 1e6)} USDC</dd>
          <dt>Vs market</dt>
          <dd>{res.check.overPct >= 0 ? "+" : ""}{res.check.overPct.toFixed(2)}% against CoinGecko&apos;s price</dd>
          <dt>Pool liquidity</dt>
          <dd>${Math.round(res.check.liquidityUsd).toLocaleString("en-US")} (CoinGecko)</dd>
          <dt>Route</dt>
          <dd>{res.check.route.join(", ")}</dd>
          <dt>Simulated at</dt>
          <dd>slot {res.slot.toLocaleString("en-US")}, {res.unitsConsumed?.toLocaleString("en-US")} compute units</dd>
        </dl>
      )}
    </div>
  );
}
