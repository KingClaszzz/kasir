"use client";

import { Product, SAMPLE_MENU, SavedBill, Shop, useMounted, useStored, write } from "@/lib/store";
import { short } from "@/lib/format";
import { useWallet } from "@solana/wallet-adapter-react";
import { Keypair, PublicKey } from "@solana/web3.js";
import { useState } from "react";

const CURRENCIES = ["idr", "usd", "eur", "sgd", "myr", "php", "thb", "vnd", "inr", "ngn", "gbp", "jpy"];

const valid = (s: string) => {
  try {
    return new PublicKey(s).toBase58() === s;
  } catch {
    return false;
  }
};

function ShopForm({ initial, onSave, cta, sample }: { initial: Shop; onSave: (s: Shop, sample: boolean) => void; cta: string; sample?: boolean }) {
  const { publicKey, wallets, select, connecting, disconnect } = useWallet();
  const [name, setName] = useState(initial.name);
  const [wallet, setWalletRaw] = useState(initial.wallet);
  const [demo, setDemo] = useState(!!initial.demo);
  const setWallet = (w: string, isDemo = false) => { setWalletRaw(w); setDemo(isDemo); };
  const [currency, setCurrency] = useState(initial.currency);
  const [menu, setMenu] = useState(true);
  const [quiet, setQuiet] = useState(!!initial.quiet);
  const [error, setError] = useState("");
  const products = useStored<Product[]>("products", []);
  const mounted = useMounted();
  const installed = mounted ? wallets.filter((w) => w.readyState === "Installed") : [];
  const bad = wallet.length > 0 && !valid(wallet);

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Give the shop a name.");
    if (!valid(wallet)) return setError("Enter the Solana wallet the shop is paid to.");
    onSave({ name: name.trim().slice(0, 40), wallet, currency, quiet, demo }, !!sample && menu && currency === "idr");
  }

  return (
    <form className="form" onSubmit={save} noValidate>
      <label className="field"><span>Shop name</span><input className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
      <label className="field">
        <span>Wallet that receives USDC</span>
        <input className="input mono" value={wallet} aria-invalid={bad} placeholder="Solana address" spellCheck={false} onChange={(e) => setWallet(e.target.value.trim())} />
      </label>
      {bad && <p className="err small">That isn&apos;t a valid Solana address.</p>}
      {demo && <p className="warn small">Demo address: nobody holds its key, so real money sent to it is lost. Fine for trying the register and dry runs.</p>}
      <div className="row-actions">
        {mounted && publicKey ? (
          <>
            <button type="button" className="btn sm soft" onClick={() => setWallet(publicKey.toBase58())}>Use connected wallet</button>
            <button type="button" className="link small" onClick={() => disconnect()}>Disconnect {short(publicKey.toBase58())}</button>
          </>
        ) : installed.map((w) => (
          <button type="button" key={w.adapter.name} className="btn sm soft" disabled={connecting} onClick={() => select(w.adapter.name)}>Connect {w.adapter.name}</button>
        ))}
        <button type="button" className="link small" onClick={() => setWallet(Keypair.generate().publicKey.toBase58(), true)}>Use a demo address</button>
      </div>
      <label className="field">
        <span>Prices in</span>
        <select className="input" value={currency} onChange={(e) => setCurrency(e.target.value)}>
          {CURRENCIES.map((c) => <option key={c} value={c}>{c.toUpperCase()}</option>)}
        </select>
      </label>
      {currency !== initial.currency && products.length > 0 && (
        <p className="small muted">Product prices stay as you typed them. Update them in Products.</p>
      )}
      <label className="row-actions small"><input type="checkbox" checked={!quiet} onChange={(e) => setQuiet(!e.target.checked)} /> Say each payment out loud on this screen</label>
      {sample && currency === "idr" && (
        <label className="row-actions small"><input type="checkbox" checked={menu} onChange={(e) => setMenu(e.target.checked)} /> Start with a sample café menu</label>
      )}
      {error && <p className="err" role="alert">{error}</p>}
      <div><button className="btn">{cta}</button></div>
    </form>
  );
}

export function Setup() {
  return (
    <div className="two" style={{ marginTop: "var(--space-xl)" }}>
      <div className="panel">
        <h1 style={{ fontSize: "var(--text-2xl)" }}>Set up your register</h1>
        <ShopForm
          initial={{ name: "", wallet: "", currency: "idr" }}
          cta="Open the register"
          sample
          onSave={(s, menu) => {
            if (menu) write("products", SAMPLE_MENU);
            write("shop", s);
          }}
        />
      </div>
      <div className="panel" style={{ background: "var(--color-paper-3)" }}>
        <h2>What stays where</h2>
        <p>Your shop name, menu and printed bills are saved in this browser only. Payments go straight to your wallet on Solana, and the Sales tab reads them back from the chain.</p>
        <p className="muted small">Kasir never sees a private key. Paste the address of a wallet you already use, like Phantom or Solflare, and the key stays in that wallet. To move to another device, enter the same address there or restore a backup. A demo address is a random one whose key was never kept: use it only to try things.</p>
      </div>
    </div>
  );
}

function Backup({ shop }: { shop: Shop }) {
  const products = useStored<Product[]>("products", []);
  const bills = useStored<SavedBill[]>("bills", []);
  const [msg, setMsg] = useState("");

  function download() {
    const blob = new Blob([JSON.stringify({ kasir: 1, shop, products, bills }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `kasir-${shop.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function restore(file?: File) {
    if (!file) return;
    try {
      const d = JSON.parse(await file.text());
      if (d.kasir !== 1 || !d.shop?.wallet || !valid(d.shop.wallet) || !Array.isArray(d.products) || !Array.isArray(d.bills)) throw 0;
      write("products", d.products);
      write("bills", d.bills);
      write("shop", d.shop);
      setMsg(`Restored ${d.shop.name}. Products: ${d.products.length}. Saved bills: ${d.bills.length}.`);
    } catch {
      setMsg("That file isn't a Kasir backup.");
    }
  }

  return (
    <>
      <p className="muted">Move this register to another phone or browser. The backup holds the shop, menu and bill list, never any keys.</p>
      <div className="row-actions">
        <button className="btn soft" onClick={download}>Download backup</button>
        <label className="btn line">Restore<input type="file" accept="application/json" className="visually-hidden" onChange={(e) => restore(e.target.files?.[0])} /></label>
      </div>
      {msg && <p className="small" role="status">{msg}</p>}
    </>
  );
}

export default function Settings({ shop }: { shop: Shop }) {
  const [saved, setSaved] = useState(false);
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="two">
      <div className="panel">
        <h2>Shop</h2>
        <ShopForm key={JSON.stringify(shop)} initial={shop} cta={saved ? "Saved" : "Save"} onSave={(s) => { write("shop", s); setSaved(true); setTimeout(() => setSaved(false), 1500); }} />
      </div>
      <div className="panel">
        <h2>This device</h2>
        <Backup shop={shop} />
        <hr className="cut" />
        <p className="muted">Clears the shop, menu and bill list from this browser. Payments already made stay on chain and in your wallet.</p>
        <div>
          <button className="btn line" onClick={() => {
            if (!confirm) return setConfirm(true);
            write("products", []);
            write("bills", []);
            write("shop", null);
          }}>{confirm ? "Press again to clear" : "Clear this device"}</button>
        </div>
      </div>
    </div>
  );
}
