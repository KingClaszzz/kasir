"use client";

import { QrBlock, ShareLinks, usePaid } from "@/components/BillSheet";
import DryRun from "@/components/DryRun";
import Receipt, { billFromParams } from "@/components/Receipt";
import { fiat } from "@/lib/format";
import { Product, SavedBill, Shop, useStored, write } from "@/lib/store";
import Link from "next/link";
import { useCallback, useState } from "react";

type Line = { name: string; price: number; qty: number };

function label(lines: Line[]) {
  const full = lines.map((l) => `${l.qty}x ${l.name}`).join(", ");
  return full.length <= 60 ? full : `${lines.reduce((n, l) => n + l.qty, 0)} items`;
}

function Charging({ qs, shop, onDone }: { qs: string; shop: string; onDone: () => void }) {
  const bills = useStored<SavedBill[]>("bills", []);
  const markPaid = useCallback((p: { signature: string }) => {
    write("bills", bills.map((b) => (b.qs === qs ? { ...b, paid: p.signature } : b)));
  }, [bills, qs]);
  const { paid } = usePaid(qs, markPaid);
  return (
    <div style={{ display: "grid", gap: "var(--space-md)" }}>
      <div className="print-area">
        <Receipt bill={billFromParams(new URLSearchParams(qs))} title={shop} stamp={paid ? "LUNAS" : undefined}>
          <QrBlock qs={qs} paid={paid} />
        </Receipt>
      </div>
      {paid ? <button className="btn wide soft" onClick={() => window.print()}>Print receipt</button> : <ShareLinks qs={qs} />}
      <button className={paid ? "btn wide" : "btn wide line"} onClick={onDone}>{paid ? "Next sale" : "Cancel and start over"}</button>
      {!paid && (
        <details>
          <summary className="small">No customer wallet at hand? Dry run this bill on mainnet.</summary>
          <div style={{ marginTop: "var(--space-sm)" }}><DryRun getQs={async () => qs} /></div>
        </details>
      )}
    </div>
  );
}

export default function Register({ shop }: { shop: Shop }) {
  const products = useStored<Product[]>("products", []);
  const bills = useStored<SavedBill[]>("bills", []);
  const [cart, setCart] = useState<Line[]>([]);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [qs, setQs] = useState("");

  const total = cart.reduce((s, l) => s + l.price * l.qty, 0);

  function add(name: string, price: number) {
    setCart((c) => {
      const i = c.findIndex((l) => l.name === name && l.price === price);
      return i < 0 ? [...c, { name, price, qty: 1 }] : c.map((l, j) => (j === i ? { ...l, qty: l.qty + 1 } : l));
    });
  }
  const bump = (i: number, d: number) => setCart((c) => c.map((l, j) => (j === i ? { ...l, qty: l.qty + d } : l)).filter((l) => l.qty > 0));

  async function charge() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/bill", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ merchant: shop.wallet, amount: total, currency: shop.currency, label: label(cart) }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.message);
      const b = billFromParams(new URLSearchParams(j.params));
      write("bills", [{ qs: j.params, label: b.label, amount: b.amount, cur: b.cur, usdc: b.usdc, t: b.t }, ...bills].slice(0, 200));
      setQs(j.params);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="register">
      <div style={{ display: "grid", gap: "var(--space-md)" }}>
        {products.length === 0 && (
          <div className="empty">
            <p>No products yet. Add your menu, or charge a custom amount below.</p>
            <Link className="btn sm soft" href="/app?tab=products">Add products</Link>
          </div>
        )}
        <div className="tiles">
          {products.map((p) => (
            <button key={p.id} className="tile" onClick={() => add(p.name, p.price)} disabled={!!qs}>
              <b>{p.name}</b>
              <span className="num">{fiat(p.price, shop.currency)}</span>
            </button>
          ))}
          <form className="tile custom" onSubmit={(e) => { e.preventDefault(); const n = Number(custom); if (n > 0) { add("Custom", n); setCustom(""); } }}>
            <b>Custom amount</b>
            <div className="row-actions" style={{ flexWrap: "nowrap" }}>
              <input className="input mono" inputMode="decimal" aria-label="Custom amount" placeholder="0" value={custom} disabled={!!qs} onChange={(e) => setCustom(e.target.value.replace(/[^\d.]/g, ""))} />
              <button className="btn sm" disabled={!!qs || !(Number(custom) > 0)}>Add</button>
            </div>
          </form>
        </div>
      </div>

      <aside aria-label="Current sale">
        {qs ? (
          <Charging qs={qs} shop={shop.name} onDone={() => { setQs(""); setCart([]); }} />
        ) : (
          <div className="receipt">
            <div className="head"><strong>Current sale</strong><span>{shop.name}</span></div>
            <hr className="cut" />
            {cart.length === 0 && <p className="muted small" style={{ textAlign: "center", fontFamily: "var(--font-body)" }}>Tap a product to start.</p>}
            {cart.map((l, i) => (
              <div className="line" key={`${l.name}-${l.price}`}>
                <span className="qty">
                  <button aria-label={`One less ${l.name}`} onClick={() => bump(i, -1)}>−</button>
                  <span>{l.qty}x {l.name}</span>
                  <button aria-label={`One more ${l.name}`} onClick={() => bump(i, 1)}>+</button>
                </span>
                <span>{fiat(l.price * l.qty, shop.currency)}</span>
              </div>
            ))}
            <hr className="cut" />
            <div className="line total"><span>Total</span><span>{fiat(total, shop.currency)}</span></div>
            <div style={{ marginTop: "var(--space-md)", fontFamily: "var(--font-body)" }}>
              <button className="btn wide" disabled={!total || busy} onClick={charge}>{busy ? "Locking the rate…" : `Charge ${fiat(total, shop.currency)}`}</button>
              {error && <p className="err small" role="alert" style={{ marginTop: "var(--space-xs)" }}>{error}</p>}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
