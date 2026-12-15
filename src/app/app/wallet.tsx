"use client";

import { fiat, num, short, usdShort } from "@/lib/format";
import { Shop } from "@/lib/store";
import Link from "next/link";
import { useState } from "react";

type Row = { mint: string; symbol: string | null; amount: number; usd: number };
type Balances = { rows: Row[]; hidden: number; totalUsd: number; totalFiat: number };

// The shop wallet chip. Balances load only when opened, since the register screen faces customers.
export default function WalletChip({ shop }: { shop: Shop }) {
  const [data, setData] = useState<Balances | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  function load(open: boolean) {
    if (!open) return;
    setError("");
    fetch(`/api/balances?wallet=${shop.wallet}&cur=${shop.currency}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.message);
        setData(j);
      })
      .catch((e) => setError(e.message || "Couldn't read the wallet."));
  }

  async function copy() {
    await navigator.clipboard.writeText(shop.wallet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <details className="wallet-pop" onToggle={(e) => load(e.currentTarget.open)}>
      <summary className="chip mono">{short(shop.wallet)}</summary>
      <div className="wallet-panel">
        <div>
          <p className="muted small">Shop wallet</p>
          <p className="wallet-total">{data ? fiat(Math.round(data.totalFiat), shop.currency) : error ? "–" : "…"}</p>
          {data && <p className="muted small">{usdShort(data.totalUsd)} at CoinGecko prices</p>}
        </div>
        {error && <p className="err small" role="alert">{error}</p>}
        {data && (
          <ul className="wallet-rows">
            {data.rows.map((r) => (
              <li key={r.mint}>
                <span className="tok">{r.symbol ?? short(r.mint)}</span>
                <span className="mono">{r.amount >= 1e5 ? r.amount.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 }) : num(r.amount)}</span>
                <span className="mono muted">{usdShort(r.usd)}</span>
              </li>
            ))}
            {data.hidden > 0 && <li className="muted small">{data.hidden} more tokens with no price or under one cent</li>}
          </ul>
        )}
        {!data && !error && <div className="skel" style={{ height: 96 }} />}
        <div className="row-actions">
          <button className="btn sm soft" onClick={copy}>{copied ? "Copied" : "Copy address"}</button>
          <a className="btn sm soft" href={`https://solscan.io/account/${shop.wallet}`} target="_blank" rel="noreferrer">Solscan</a>
          <Link className="btn sm line" href="/app?tab=settings">Change wallet</Link>
        </div>
        <p className="muted small">Read from Solana, priced with data by <a href="https://www.coingecko.com/en/api">CoinGecko API</a>.</p>
      </div>
    </details>
  );
}
