"use client";

import { QrBlock, ShareLinks, usePaid } from "@/components/BillSheet";
import Receipt, { billFromParams } from "@/components/Receipt";
import { usdcFmt } from "@/lib/format";
import { Shop, useStored } from "@/lib/store";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function Bill() {
  const sp = useSearchParams();
  const qs = sp.toString();
  const bill = billFromParams(sp);
  const { paid, checked } = usePaid(qs);
  const shop = useStored<Shop | null>("shop", null);

  if (!sp.get("ref") || !bill.usdc) {
    return (
      <div className="empty" style={{ marginTop: "var(--space-xl)" }}>
        <h1 style={{ fontSize: "var(--text-2xl)" }}>This bill link is incomplete.</h1>
        <p>Ask the shop for the link again, or print a new bill.</p>
        <Link className="btn" href="/app">Open the register</Link>
      </div>
    );
  }

  return (
    <div className="demo" style={{ marginTop: "var(--space-xl)" }}>
      <div className="print-area">
        <Receipt bill={bill} title={shop?.wallet === bill.to ? shop.name : undefined} stamp={paid ? "LUNAS" : undefined}>
          <QrBlock qs={qs} paid={paid} />
        </Receipt>
      </div>
      <div className="panel">
        <div>
          <h1 style={{ fontSize: "var(--text-2xl)" }}>{paid ? "Paid." : "Waiting for payment"}</h1>
          <p className="muted" aria-live="polite">
            {paid ? `${usdcFmt(paid.received)} USDC is in the shop's wallet.` : checked ? "Checking the chain every five seconds." : "Checking the chain…"}
          </p>
        </div>
        {paid ? <div><button className="btn soft" onClick={() => window.print()}>Print receipt</button></div> : <ShareLinks qs={qs} />}
        <p className="muted small">The Blink renders this bill as a pay card on X. The pay page lets a customer compare every token in their wallet before paying.</p>
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<div className="skel" style={{ height: 400, marginTop: 40 }} />}><Bill /></Suspense>;
}
