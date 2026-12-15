"use client";

import { fiat } from "@/lib/format";
import { Product, Shop, useStored, write } from "@/lib/store";
import { useState } from "react";

export default function Products({ shop }: { shop: Shop }) {
  const products = useStored<Product[]>("products", []);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");

  const set = (id: string, patch: Partial<Product>) => write("products", products.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  function add(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(price);
    if (!name.trim() || !(n > 0)) return;
    write("products", [...products, { id: crypto.randomUUID(), name: name.trim().slice(0, 30), price: n }]);
    setName("");
    setPrice("");
  }

  return (
    <div style={{ display: "grid", gap: "var(--space-lg)" }}>
      <form className="panel" onSubmit={add}>
        <h3>Add a product</h3>
        <div className="row-actions" style={{ alignItems: "end" }}>
          <label className="field" style={{ flex: "2 1 200px" }}><span>Name</span><input className="input" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} /></label>
          <label className="field" style={{ flex: "1 1 140px" }}><span>Price in {shop.currency.toUpperCase()}</span><input className="input mono" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))} /></label>
          <button className="btn" disabled={!name.trim() || !(Number(price) > 0)}>Add</button>
        </div>
      </form>

      {products.length === 0 ? (
        <div className="empty"><p>No products yet. Anything you add here becomes a tile on the register.</p></div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th className="num">Price</th><th className="num">Shown as</th><th><span className="visually-hidden">Remove</span></th></tr></thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td><input className="input" aria-label="Name" value={p.name} maxLength={30} onChange={(e) => set(p.id, { name: e.target.value })} /></td>
                  <td className="num"><input className="input mono" aria-label="Price" inputMode="decimal" style={{ maxWidth: 160, textAlign: "right" }} value={p.price} onChange={(e) => set(p.id, { price: Number(e.target.value.replace(/[^\d.]/g, "")) || 0 })} /></td>
                  <td className="num mono">{fiat(p.price, shop.currency)}</td>
                  <td><button className="btn sm line" onClick={() => write("products", products.filter((x) => x.id !== p.id))}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
