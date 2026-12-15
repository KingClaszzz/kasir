import { num, usdShort } from "@/lib/format";

export type Option = {
  mint: string; symbol: string; name: string; pay: number; costUsd: number; overPct: number; impactPct: number;
  liquidityUsd: number; route: string[]; verdict: "ok" | "warn" | "block"; reasons: string[];
};

const VERDICT = { ok: "Good", warn: "Caution", block: "Refused" };

export default function OptionsTable({ opts, onPay, paying, done }: { opts: Option[]; onPay?: (o: Option) => void; paying?: string; done?: boolean }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr><th>Token</th><th className="num">You pay</th><th className="num">Vs market</th><th className="num">Liquidity</th><th>Check</th>{onPay && <th><span className="visually-hidden">Action</span></th>}</tr>
        </thead>
        <tbody>
          {opts.map((o, i) => (
            <tr key={o.mint} className={i === 0 && o.verdict !== "block" ? "pick" : undefined}>
              <td><span className="tok">{o.symbol}</span></td>
              <td className="num mono">{o.pay ? num(o.pay) : "–"}</td>
              <td className="num mono">{o.pay ? `${o.overPct >= 0 ? "+" : ""}${o.overPct.toFixed(2)}%` : "–"}</td>
              <td className="num mono">{o.liquidityUsd ? usdShort(o.liquidityUsd) : "–"}</td>
              <td><span className={`verdict ${o.verdict}`}>{VERDICT[o.verdict]}</span><div className="why">{o.reasons[0]}</div></td>
              {onPay && (
                <td>{o.verdict !== "block" && (
                  <button className={i === 0 ? "btn sm" : "btn sm soft"} disabled={!!paying || done} onClick={() => onPay(o)}>
                    {paying === o.mint ? "Signing…" : "Pay"}
                  </button>
                )}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
