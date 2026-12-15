import { fiat, short, usdcFmt } from "@/lib/format";

export type BillView = { label: string; amount: number; cur: string; usdc: number; rate: number; to: string; t: number };

export function billFromParams(sp: URLSearchParams): BillView {
  return {
    label: sp.get("label") ?? "", amount: Number(sp.get("amount")), cur: sp.get("cur") ?? "idr",
    usdc: Number(sp.get("usdc")) / 1e6, rate: Number(sp.get("rate")), to: sp.get("to") ?? "", t: Number(sp.get("t")),
  };
}

// The bill as a printed receipt. Items come from the label ("2x Kopi susu, 1x Roti").
export default function Receipt({ bill, stamp, children, title = "kasir" }: { bill: BillView; stamp?: string; children?: React.ReactNode; title?: string }) {
  const items = bill.label.split(", ").filter(Boolean);
  const time = bill.t ? new Date(bill.t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
  return (
    <section className="receipt" aria-label="Bill">
      <div className="head"><strong>{title}</strong><span>{time}</span></div>
      <hr className="cut" />
      {items.map((it, i) => <div className="line" key={i}><span>{it}</span></div>)}
      <hr className="cut" />
      <div className="line total"><span>Total</span><span>{fiat(bill.amount, bill.cur)}</span></div>
      <div className="line dim"><span>Shop receives</span><span>{usdcFmt(bill.usdc)} USDC</span></div>
      <div className="line dim"><span>Rate</span><span>1 USDC = {fiat(bill.rate, bill.cur)}</span></div>
      {bill.to && <div className="line dim"><span>To</span><span>{short(bill.to)}</span></div>}
      {children && <><hr className="cut" />{children}</>}
      <p className="foot-note">Rate and checks: data by <a href="https://www.coingecko.com/en/api">CoinGecko API</a></p>
      {stamp && <div className="stamp" aria-hidden="true">{stamp}</div>}
    </section>
  );
}
