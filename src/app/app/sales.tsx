"use client";

import { fiat, num, short, usdcFmt } from "@/lib/format";
import { Shop } from "@/lib/store";
import { PublicKey } from "@solana/web3.js";
import { useEffect, useState } from "react";

type Sale = {
  signature: string; time: number | null; label: string | null; usdc: number; payer: string;
  paidWith: { mint: string; amount: number; symbol: string | null } | null;
  rateAtSale: number | null; fiatAtSale: number | null; fiatNow: number;
};
type Ledger = { wallet: string; currency: string; rateNow: number; sales: Sale[] };

function RateChart({ cur }: { cur: string }) {
  const [pts, setPts] = useState<[number, number][] | null>(null);
  useEffect(() => {
    fetch(`/api/fx?cur=${cur}&days=7`).then((r) => r.json()).then((j) => setPts(j.prices ?? [])).catch(() => setPts([]));
  }, [cur]);
  if (!pts) return <div className="skel" style={{ height: 160 }} />;
  if (pts.length < 2) return <p className="muted small">Rate history isn&apos;t available right now.</p>;
  const ys = pts.map((p) => p[1]);
  const [lo, hi] = [Math.min(...ys), Math.max(...ys)];
  // Keep at least a 1% band so a quiet stablecoin week doesn't read as a storm.
  const mid = (lo + hi) / 2;
  const [blo, bhi] = [Math.min(lo, mid * 0.995), Math.max(hi, mid * 1.005)];
  const x = (i: number) => (i / (pts.length - 1)) * 100;
  const y = (v: number) => 95 - ((v - blo) / (bhi - blo)) * 90;
  const d = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(2)},${y(p[1]).toFixed(2)}`).join("");
  const change = ((ys.at(-1)! / ys[0]) - 1) * 100;
  return (
    <figure style={{ margin: 0, display: "grid", gap: "var(--space-xs)" }}>
      <svg className="chart" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`USDC in ${cur.toUpperCase()} over 7 days, from ${fiat(ys[0], cur)} to ${fiat(ys.at(-1)!, cur)}`}>
        <path className="a" d={`${d}L100,100L0,100Z`} />
        <path className="l" d={d} />
      </svg>
      <figcaption className="small muted">
        1 USDC = <span className="mono">{fiat(ys.at(-1)!, cur)}</span> now, {change >= 0 ? "+" : ""}{change.toFixed(2)}% in 7 days. Low {fiat(lo, cur)}, high {fiat(hi, cur)}. Data by CoinGecko API.
      </figcaption>
    </figure>
  );
}

function csv(l: Ledger) {
  const rows = [["time_utc", "item", "paid_with", "paid_amount", "usdc_received", `${l.currency}_at_sale`, `${l.currency}_now`, "payer", "signature"]];
  for (const s of l.sales) {
    rows.push([s.time ? new Date(s.time * 1000).toISOString() : "", s.label ?? "", s.paidWith?.symbol ?? "", String(s.paidWith?.amount ?? ""), String(s.usdc), String(s.fiatAtSale ?? ""), String(s.fiatNow), s.payer, s.signature]);
  }
  const body = rows.map((r) => r.map((c) => `"${c.replaceAll('"', '""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([body], { type: "text/csv" }));
  a.download = `kasir-sales-${short(l.wallet)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function Sales({ shop }: { shop: Shop }) {
  const [wallet, setWallet] = useState(shop.wallet);
  const [input, setInput] = useState("");
  const [data, setData] = useState<Ledger | null>(null);
  const [error, setError] = useState("");
  const [onlyKasir, setOnlyKasir] = useState(false);

  useEffect(() => {
    let live = true;
    fetch(`/api/ledger?wallet=${wallet}&cur=${shop.currency}`)
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.message); return j; })
      .then((j) => live && (setData(j), setError("")))
      .catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [wallet, shop.currency]);

  const list = data ? data.sales.filter((s) => !onlyKasir || s.label) : [];
  const usdc = list.reduce((n, s) => n + s.usdc, 0);
  const atSale = list.reduce((n, s) => n + (s.fiatAtSale ?? s.fiatNow), 0);
  const now = list.reduce((n, s) => n + s.fiatNow, 0);
  const cur = shop.currency;
  const loading = !data && !error;

  return (
    <div style={{ display: "grid", gap: "var(--space-lg)" }}>
      <div className="stats">
        <div className="stat"><span>Payments</span><b>{loading ? "…" : list.length}</b></div>
        <div className="stat"><span>USDC received</span><b>{loading ? "…" : usdcFmt(usdc)}</b></div>
        <div className="stat"><span>Worth now</span><b>{loading ? "…" : fiat(now, cur)}</b></div>
        <div className="stat"><span>Rate move since each sale</span><b className={now - atSale >= 0 ? "ok" : "err"}>{loading ? "…" : `${now - atSale >= 0 ? "+" : ""}${fiat(now - atSale, cur)}`}</b></div>
      </div>

      <div className="two">
        <div className="panel">
          <h3>USDC in {cur.toUpperCase()}, 7 days</h3>
          <RateChart cur={cur} />
        </div>
        <div className="panel">
          <h3>Whose sales</h3>
          <p className="muted small">Showing {wallet === shop.wallet ? "your shop wallet" : "a preview of another wallet"}: <span className="mono">{short(wallet)}</span>. Any Solana wallet can be read, since sales live on chain.</p>
          <form className="row-actions" onSubmit={(e) => { e.preventDefault(); try { setWallet(new PublicKey(input.trim()).toBase58()); setData(null); } catch { setError("That isn't a valid Solana address."); } }}>
            <input className="input mono" style={{ flex: "1 1 220px" }} placeholder="Another wallet" aria-label="Wallet to preview" value={input} onChange={(e) => setInput(e.target.value)} />
            <button className="btn sm soft">Preview</button>
            {wallet !== shop.wallet && <button type="button" className="link small" onClick={() => { setWallet(shop.wallet); setData(null); }}>Back to my shop</button>}
          </form>
        </div>
      </div>

      <div className="row-actions" style={{ justifyContent: "space-between" }}>
        <label className="row-actions small"><input type="checkbox" checked={onlyKasir} onChange={(e) => setOnlyKasir(e.target.checked)} /> Only payments made through Kasir bills</label>
        <button className="btn sm soft" disabled={!list.length} onClick={() => data && csv({ ...data, sales: list })}>Export CSV</button>
      </div>

      {error && <p className="err" role="alert">{error}</p>}
      {loading && <div style={{ display: "grid", gap: "var(--space-sm)" }}>{[0, 1, 2, 3, 4].map((i) => <div key={i} className="skel" style={{ height: 22 }} />)}</div>}
      {data && list.length === 0 && (
        <div className="empty">
          <p>No USDC payments into this wallet among its last 20 transactions{onlyKasir ? " through Kasir bills" : ""}. When a customer pays a bill, it shows up here within seconds of confirming.</p>
        </div>
      )}
      {list.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>When</th><th>Item</th><th>Paid with</th><th className="num">USDC</th><th className="num">At sale</th><th className="num">Now</th><th>Tx</th></tr></thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.signature}>
                  <td className="mono">{s.time ? new Date(s.time * 1000).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "–"}</td>
                  <td>{s.label ?? <span className="muted">Direct transfer</span>}</td>
                  <td className="mono">{s.paidWith ? `${num(s.paidWith.amount)} ${s.paidWith.symbol ?? short(s.paidWith.mint)}` : "–"}</td>
                  <td className="num mono">{usdcFmt(s.usdc)}</td>
                  <td className="num mono">{s.fiatAtSale ? fiat(s.fiatAtSale, cur) : "–"}</td>
                  <td className="num mono">{fiat(s.fiatNow, cur)}</td>
                  <td><a className="mono small" href={`https://solscan.io/tx/${s.signature}`}>{short(s.signature)}</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
