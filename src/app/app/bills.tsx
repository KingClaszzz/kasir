"use client";

import { fiat, usdcFmt } from "@/lib/format";
import { SavedBill, useStored, write } from "@/lib/store";
import Link from "next/link";
import { useState } from "react";

const LOCK_MS = 30 * 60_000;

export default function Bills() {
  const bills = useStored<SavedBill[]>("bills", []);
  const [checking, setChecking] = useState("");
  const [now] = useState(() => Date.now());

  async function check(b: SavedBill) {
    setChecking(b.qs);
    try {
      const j = await (await fetch(`/api/status?${b.qs}`)).json();
      if (j.paid) write("bills", bills.map((x) => (x.qs === b.qs ? { ...x, paid: j.signature } : x)));
    } finally {
      setChecking("");
    }
  }

  if (!bills.length) {
    return (
      <div className="empty">
        <p>Bills you print on this device show up here, with their payment status.</p>
        <Link className="btn sm" href="/app?tab=register">Print a bill</Link>
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Printed</th><th>Items</th><th className="num">Total</th><th className="num">USDC</th><th>Status</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
        <tbody>
          {bills.map((b) => {
            const expired = now - b.t > LOCK_MS;
            return (
              <tr key={b.qs}>
                <td className="mono">{new Date(b.t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                <td>{b.label}</td>
                <td className="num mono">{fiat(b.amount, b.cur)}</td>
                <td className="num mono">{usdcFmt(b.usdc)}</td>
                <td>
                  {b.paid ? <a className="verdict ok" href={`https://solscan.io/tx/${b.paid}`}>Paid</a> : <span className={`verdict ${expired ? "block" : "warn"}`}>{expired ? "Rate lock expired" : "Open"}</span>}
                </td>
                <td>
                  <div className="row-actions" style={{ flexWrap: "nowrap" }}>
                    <Link className="btn sm soft" href={`/bill?${b.qs}`}>Open</Link>
                    {!b.paid && <button className="btn sm line" disabled={checking === b.qs} onClick={() => check(b)}>{checking === b.qs ? "Checking…" : "Check chain"}</button>}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
