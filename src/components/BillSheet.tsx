"use client";

import { announce } from "@/lib/announce";
import { usdcFmt } from "@/lib/format";
import { Shop, useStored } from "@/lib/store";
import QRCode from "qrcode";
import { useEffect, useState } from "react";

export type Paid = { signature: string; received: number; blockTime?: number };

// QR, share links and a live payment watch for one bill.
export function usePaid(qs: string, onPaid?: (p: Paid) => void) {
  const [paid, setPaid] = useState<Paid | null>(null);
  const [checked, setChecked] = useState(false);
  const quiet = useStored<Shop | null>("shop", null)?.quiet;
  useEffect(() => {
    if (paid) return;
    let stop = false;
    const tick = async () => {
      try {
        const r = await fetch(`/api/status?${qs}`);
        const j = await r.json();
        if (stop || !r.ok) return;
        setChecked(true);
        if (j.paid) {
          setPaid(j);
          onPaid?.(j);
          const sp = new URLSearchParams(qs);
          const fresh = Date.now() / 1000 - (j.blockTime ?? 0) < 120; // don't re-announce an old bill on reload
          if (!quiet && fresh) announce(Number(sp.get("amount")), sp.get("cur") ?? "idr");
        }
      } catch {}
    };
    tick();
    const id = setInterval(tick, 5000);
    return () => { stop = true; clearInterval(id); };
  }, [qs, paid, onPaid, quiet]);
  return { paid, checked };
}

export function QrBlock({ qs, paid }: { qs: string; paid: Paid | null }) {
  const [qr, setQr] = useState("");
  const [local, setLocal] = useState(false);
  useEffect(() => {
    setLocal(window.location.protocol !== "https:"); // eslint-disable-line react-hooks/set-state-in-effect -- only known in the browser
    // Solana Pay transaction request: the wallet fetches the transaction from /api/pay.
    const action = `${window.location.origin}/api/pay?${qs}&token=auto`;
    QRCode.toDataURL(`solana:${encodeURIComponent(action)}`, { margin: 1, width: 440, errorCorrectionLevel: "L" }).then(setQr);
  }, [qs]);

  if (paid) {
    return (
      <div className="qr">
        <p className="ok" style={{ fontSize: "var(--text-md)" }}>Received {usdcFmt(paid.received)} USDC</p>
        <a className="small" href={`https://solscan.io/tx/${paid.signature}`}>View on Solscan</a>
      </div>
    );
  }
  return (
    <div className="qr">
      {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL, nothing to optimise */}
      {qr ? <img src={qr} alt="Solana Pay QR code for this bill" width={220} height={220} /> : <div className="skel" style={{ width: 220, height: 220 }} />}
      <p>Scan with Phantom, Solflare or Backpack. Pay with any token.</p>
      {local && <p className="warn small">Wallets only accept QR codes that point to an https address. Open Kasir from its deployed URL to scan this.</p>}
    </div>
  );
}

export function ShareLinks({ qs }: { qs: string }) {
  const [copied, setCopied] = useState("");
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const links = {
    blink: `https://dial.to/?action=${encodeURIComponent(`solana-action:${origin}/api/pay?${qs}`)}`,
    page: `${origin}/pay?${qs}`,
  };
  async function copy(k: keyof typeof links) {
    await navigator.clipboard.writeText(links[k]);
    setCopied(k);
    setTimeout(() => setCopied(""), 1500);
  }
  return (
    <div className="row-actions">
      <a className="btn sm" href={links.page} target="_blank" rel="noreferrer">Open pay page</a>
      <button className="btn sm soft" onClick={() => copy("blink")}>{copied === "blink" ? "Copied" : "Copy Blink"}</button>
      <button className="btn sm soft" onClick={() => copy("page")}>{copied === "page" ? "Copied" : "Copy link"}</button>
    </div>
  );
}
