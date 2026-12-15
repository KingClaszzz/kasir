"use client";

import Receipt, { billFromParams } from "@/components/Receipt";
import OptionsTable, { Option } from "@/components/OptionsTable";
import { short } from "@/lib/format";
import { useMounted } from "@/lib/store";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey, VersionedTransaction } from "@solana/web3.js";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

function Pay() {
  const sp = useSearchParams();
  const qs = sp.toString();
  const bill = billFromParams(sp);
  const { connection } = useConnection();
  const { publicKey, wallets, select, disconnect, connected, connecting, sendTransaction } = useWallet();
  const [manual, setManual] = useState("");
  const [viewing, setViewing] = useState("");
  const [opts, setOpts] = useState<Option[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState("");
  const [sig, setSig] = useState("");
  const mounted = useMounted();

  async function load(addr: string) {
    setViewing(addr);
    setLoading(true);
    setError("");
    setOpts(null);
    try {
      const r = await fetch(`/api/options?${qs}&wallet=${addr}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.message);
      setOpts(j.options);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const own = publicKey?.toBase58();
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetching options is the sync this effect exists for
    if (own) load(own);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [own]);

  async function pay(o: Option) {
    if (!publicKey) return;
    setPaying(o.mint);
    setError("");
    try {
      const r = await fetch(`/api/pay?${qs}&token=${o.mint}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ account: publicKey.toBase58() }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.message);
      setSig(await sendTransaction(VersionedTransaction.deserialize(Buffer.from(j.transaction, "base64")), connection));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPaying("");
    }
  }

  if (!bill.usdc) {
    return (
      <div className="empty" style={{ marginTop: "var(--space-xl)" }}>
        <h1 style={{ fontSize: "var(--text-2xl)" }}>This pay link is incomplete.</h1>
        <p>Ask the shop for the link again.</p>
        <Link className="btn" href="/">Kasir home</Link>
      </div>
    );
  }

  const installed = mounted ? wallets.filter((w) => w.readyState === "Installed") : [];
  const isOwn = !!own && viewing === own;

  return (
    <div className="demo" style={{ marginTop: "var(--space-xl)" }}>
      <Receipt bill={bill} stamp={sig ? "LUNAS" : undefined}>
        {sig ? (
          <div className="qr"><p className="ok" style={{ fontSize: "var(--text-md)" }}>Sent.</p><a className="small" href={`https://solscan.io/tx/${sig}`}>View on Solscan</a></div>
        ) : mounted && connected && own ? (
          <div className="qr"><p>Paying from {short(own)}</p><button className="link small" onClick={() => disconnect()}>Disconnect</button></div>
        ) : (
          <div style={{ display: "grid", gap: "var(--space-xs)", fontFamily: "var(--font-body)" }}>
            {installed.length ? installed.map((w) => (
              <button key={w.adapter.name} className="btn wide" onClick={() => select(w.adapter.name)} disabled={connecting}>
                {connecting ? "Connecting…" : `Connect ${w.adapter.name}`}
              </button>
            )) : <p className="qr"><span>No Solana wallet in this browser. Scan the shop&apos;s QR with a phone wallet, or preview a wallet on the right.</span></p>}
          </div>
        )}
      </Receipt>

      <div className="panel">
        <div>
          <h1 style={{ fontSize: "var(--text-2xl)" }}>Pay with what you hold.</h1>
          <p className="muted">Every token in the wallet, priced for this bill and checked against CoinGecko before you sign.</p>
        </div>

        <form className="row-actions" onSubmit={(e) => { e.preventDefault(); try { load(new PublicKey(manual.trim()).toBase58()); } catch { setError("That isn't a valid Solana address."); } }}>
          <label className="field" style={{ flex: "1 1 260px" }}>
            <span>Or preview any wallet, read only</span>
            <input className="input mono" placeholder="Solana address" value={manual} spellCheck={false} onChange={(e) => setManual(e.target.value)} />
          </label>
          <button className="btn soft" style={{ alignSelf: "end" }}>Preview</button>
        </form>

        {error && <p className="err" role="alert">{error}</p>}
        {loading && <div style={{ display: "grid", gap: "var(--space-sm)" }} aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="skel" style={{ height: 22 }} />)}</div>}
        {!loading && !opts && !error && <p className="muted small">Connect a wallet or preview one to see what this bill costs in each token it holds.</p>}
        {opts?.length === 0 && <p className="muted">{short(viewing)} holds nothing Kasir can price. It needs USDC, SOL or a token with a CoinGecko market price.</p>}
        {!!opts?.length && <OptionsTable opts={opts} onPay={isOwn ? pay : undefined} paying={paying} done={!!sig} />}
        {opts && <p className="muted small">&ldquo;Vs market&rdquo; is what the swap costs over the token&apos;s CoinGecko price. Kasir refuses anything over 3%, or a pool under $10,000 of liquidity.</p>}
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<div className="skel" style={{ height: 400, marginTop: 40 }} />}><Pay /></Suspense>;
}
