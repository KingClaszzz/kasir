"use client";

import DryRun, { DryResult } from "@/components/DryRun";
import Logo3D from "@/components/Logo3D";
import Receipt, { billFromParams, BillView } from "@/components/Receipt";
import { Keypair } from "@solana/web3.js";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";

const SAMPLE = { label: "2x Kopi susu, 1x Roti bakar", amount: 56000, currency: "idr" };

function useLiveRate() {
  const [live, setLive] = useState<{ rate: number; t: number } | "failed" | null>(null);
  useEffect(() => {
    fetch("/api/fx?cur=idr&days=1")
      .then((r) => r.json())
      .then((j) => setLive(j.prices?.length ? { rate: j.prices.at(-1)[1], t: Date.now() } : "failed"))
      .catch(() => setLive("failed"));
  }, []);
  return live;
}

const COINS = [
  { sym: "SOL", img: "https://coin-images.coingecko.com/coins/images/4128/large/solana.png", x: "-2%", y: "22%", size: 80, delay: 0 },
  { sym: "BONK", img: "https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg", x: "84%", y: "4%", size: 72, delay: -1.6 },
  { sym: "JUP", img: "https://coin-images.coingecko.com/coins/images/34188/large/jup.png", x: "88%", y: "56%", size: 64, delay: -3.1 },
  { sym: "WIF", img: "https://coin-images.coingecko.com/coins/images/33566/large/dogwifhat.jpg", x: "2%", y: "70%", size: 58, delay: -2.2 },
];

function Coin({ img, size, x, y, delay }: (typeof COINS)[number]) {
  return (
    <div className="coin" style={{ left: x, top: y, width: size, height: size, animationDelay: `${delay}s` }} aria-hidden="true">
      <div className="coin-spin" style={{ animationDelay: `${delay}s` }}>
        {Array.from({ length: 7 }, (_, i) => <span key={i} className="coin-edge" style={{ transform: `translateZ(${-i}px)` }} />)}
        {/* eslint-disable-next-line @next/next/no-img-element -- token logos from CoinGecko */}
        <img className="coin-face" src={img} alt="" width={size} height={size} />
        {/* eslint-disable-next-line @next/next/no-img-element -- token logos from CoinGecko */}
        <img className="coin-face back" src={img} alt="" width={size} height={size} />
      </div>
    </div>
  );
}

// Pointer position as -1..1 on both axes, written to CSS variables so the browser does the 3D.
export function useTilt<T extends HTMLElement>() {
  return {
    onPointerMove: (e: React.PointerEvent<T>) => {
      if (e.pointerType !== "mouse") return; // touch scrolls; it shouldn't tilt
      const r = e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.setProperty("--px", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
      e.currentTarget.style.setProperty("--py", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
    },
    onPointerLeave: (e: React.PointerEvent<T>) => {
      e.currentTarget.style.setProperty("--px", "0");
      e.currentTarget.style.setProperty("--py", "0");
    },
  };
}

function SampleReceipt({ note }: { note: string }) {
  return (
    <div className="receipt">
      <div className="head"><strong>Warung contoh</strong><span>{note}</span></div>
      <hr className="cut" />
      <div className="line"><span>2x Kopi susu</span></div>
      <div className="line"><span>1x Roti bakar</span></div>
      <hr className="cut" />
      <div className="line total"><span>Total</span><span>Rp 56.000</span></div>
    </div>
  );
}

export function HeroStage() {
  const live = useLiveRate();
  const tilt = useTilt<HTMLDivElement>();
  const bill: BillView | null = live && live !== "failed" ? { label: SAMPLE.label, amount: SAMPLE.amount, cur: SAMPLE.currency, usdc: SAMPLE.amount / live.rate, rate: live.rate, to: "", t: live.t } : null;
  return (
    <div className="stage" {...tilt}>
      {COINS.map((c) => <Coin key={c.sym} {...c} />)}
      <div className="printer" aria-hidden="true" />
      <div className="paper">
        {bill ? <div className="printing"><Receipt bill={bill} title="Warung contoh" /></div> : live === "failed" ? <div className="printing"><SampleReceipt note="Live rate unavailable right now" /></div> : <div className="receipt" style={{ minHeight: 360 }} aria-busy="true" />}
      </div>
    </div>
  );
}

export function TiltCard({ className, children }: { className?: string; children: React.ReactNode }) {
  const tilt = useTilt<HTMLDivElement>();
  return <div className={`card tilt ${className ?? ""}`} {...tilt}>{children}</div>;
}

// Adds .in to [data-reveal] elements as they scroll into view. Content is visible without JS.
export function Reveal() {
  useEffect(() => {
    document.documentElement.classList.add("js-reveal");
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (e.target.classList.add("in"), io.unobserve(e.target))), { rootMargin: "0px 0px -10% 0px" });
    document.querySelectorAll("[data-reveal], [data-stagger]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}

async function sampleBill(): Promise<string> {
  const res = await fetch("/api/bill", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...SAMPLE, merchant: Keypair.generate().publicKey.toBase58() }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(j.message);
  return j.params;
}

export function LiveDemo() {
  const [qs, setQs] = useState("");
  const [res, setRes] = useState<DryResult | null>(null);
  const tilt = useTilt<HTMLDivElement>();
  async function getQs() {
    const p = await sampleBill();
    setQs(p);
    return p;
  }
  const bill = qs ? billFromParams(new URLSearchParams(qs)) : null;
  return (
    <div className="demo">
      {bill ? (
        <div className="tilt" {...tilt}><div className="printing" key={qs}><Receipt bill={bill} title="Warung contoh" stamp={res?.ok ? "SIMULATED" : undefined} /></div></div>
      ) : (
        <div className="tilt" {...tilt}><SampleReceipt note="The bill prints when you press pay" /></div>
      )}
      <DryRun getQs={getQs} onResult={setRes} />
    </div>
  );
}

export function WaysVisual() {
  const [qr, setQr] = useState("");
  const [host, setHost] = useState("");
  useEffect(() => {
    QRCode.toDataURL("solana:" + encodeURIComponent(`${window.location.origin}/api/pay`), { margin: 1, width: 360 }).then((url) => {
      setQr(url);
      setHost(window.location.host);
    });
  }, []);
  const tilt = useTilt<HTMLElement>();
  return (
    <div className="ways" data-stagger>
      <article className="way tilt" {...tilt}>
        <div className="vis">
          {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL */}
          {qr ? <img src={qr} alt="" width={180} height={180} style={{ borderRadius: 12 }} /> : <div className="skel" style={{ width: 180, height: 180 }} />}
        </div>
        <div className="txt"><h3>QR at the counter</h3><p className="muted">Scan from any Solana wallet. Kasir picks the best token.</p></div>
      </article>
      <article className="way tilt" {...tilt}>
        <div className="vis">
          <div className="blinkcard">
            {/* eslint-disable-next-line @next/next/no-img-element -- generated card image */}
            <img src="/api/icon?label=Kopi%20susu%20x2&price=Rp%2036.000" alt="" width={200} height={140} />
            <div><b>Pay Rp 36.000</b></div>
          </div>
        </div>
        <div className="txt"><h3>Blink on X</h3><p className="muted">Post a bill. It becomes a pay card in the feed.</p></div>
      </article>
      <article className="way tilt" {...tilt}>
        <div className="vis">
          <div className="bubble"><span>Total Rp 56.000, bayar di sini:</span><u>{host}/pay?amount=56000…</u></div>
        </div>
        <div className="txt"><h3>Link in chat</h3><p className="muted">Send it on WhatsApp. They compare tokens, then pay.</p></div>
      </article>
    </div>
  );
}

// The big mark in the closing band: follows the pointer anywhere in the band, spins a full turn per click.
export function BigLogo() {
  const ref = useRef<HTMLButtonElement>(null);
  const [spin, setSpin] = useState(0);
  useEffect(() => {
    const el = ref.current;
    const band = el?.closest("section");
    if (!el || !band) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = band.getBoundingClientRect();
      el.style.setProperty("--px", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
      el.style.setProperty("--py", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
    };
    const leave = () => { el.style.setProperty("--px", "0"); el.style.setProperty("--py", "0"); };
    band.addEventListener("pointermove", move);
    band.addEventListener("pointerleave", leave);
    return () => { band.removeEventListener("pointermove", move); band.removeEventListener("pointerleave", leave); };
  }, []);
  return (
    <button ref={ref} className="big-logo" style={{ "--spin": spin } as React.CSSProperties} onClick={() => setSpin((n) => n + 1)} aria-label="Spin the Kasir logo">
      <span className="logo-float"><Logo3D size={150} layers={14} big /></span>
    </button>
  );
}
