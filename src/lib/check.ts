import { markets } from "./coingecko";
import { Holding, quoteExactOut, USDC, WSOL } from "./solana";

export type Option = {
  mint: string;
  symbol: string;
  name: string;
  decimals: number;
  payAtoms: string; // what the payer spends, in the token's smallest unit
  pay: number; // same, in whole tokens
  costUsd: number; // payAtoms valued at CoinGecko's market price
  overPct: number; // how much more than the bill that is, in percent
  impactPct: number; // the route's own price impact, in percent
  liquidityUsd: number;
  route: string[];
  verdict: "ok" | "warn" | "block";
  reasons: string[];
};

const MAX_CANDIDATES = 8;
// shortcut: wallets with thousands of airdropped tokens get only their first 90 priced (3 CoinGecko calls), SOL and USDC first.
const MAX_PRICED = 90;

// For each token the payer holds, what paying this bill with it would really cost,
// checked against CoinGecko's market price and liquidity. Best option first.
export async function evaluate(all: Holding[], usdcAtoms: bigint): Promise<Option[]> {
  const hold = [...all].sort((a, b) => Number(b.mint === USDC || b.mint === WSOL) - Number(a.mint === USDC || a.mint === WSOL)).slice(0, MAX_PRICED);
  const billUsd = Number(usdcAtoms) / 1e6;
  const mkt = await markets(hold.map((h) => h.mint));
  const usdc = mkt.get(USDC);
  if (usdc && !usdc.priceUsd) usdc.priceUsd = 1; // the onchain feed quotes in USDC, so it leaves USDC's own price empty

  // Only look at tokens CoinGecko prices, largest balance (in USD) first.
  const candidates = hold
    .map((h) => ({ h, m: mkt.get(h.mint) }))
    .filter((c) => c.m && c.m.priceUsd > 0)
    .sort((a, b) => usd(b.h, b.m!.priceUsd) - usd(a.h, a.m!.priceUsd))
    .slice(0, MAX_CANDIDATES);

  const unpriced: Option[] = hold
    .filter((h) => !mkt.get(h.mint)?.priceUsd)
    .slice(0, 4)
    .map((h) => ({
      mint: h.mint, symbol: short(h.mint), name: "Unknown token", decimals: h.decimals,
      payAtoms: "0", pay: 0, costUsd: 0, overPct: 0, impactPct: 0, liquidityUsd: mkt.get(h.mint)?.liquidityUsd ?? 0, route: [],
      verdict: "block", reasons: ["No CoinGecko price, so the swap can't be checked."],
    }));

  const priced = await Promise.all(
    candidates.map(async ({ h, m }): Promise<Option> => {
      const base = { mint: h.mint, symbol: m!.symbol, name: m!.name, decimals: m!.decimals, liquidityUsd: m!.liquidityUsd };
      if (h.mint === USDC) {
        const enough = h.atoms >= usdcAtoms;
        return {
          ...base, payAtoms: usdcAtoms.toString(), pay: billUsd, costUsd: billUsd, overPct: 0, impactPct: 0, route: ["Direct transfer"],
          verdict: enough ? "ok" : "block",
          reasons: enough ? ["Sent as is. No swap."] : [`You hold ${fmt(Number(h.atoms) / 1e6)} USDC, the bill needs ${fmt(billUsd)}.`],
        };
      }
      try {
        const q = await quoteExactOut(h.mint, usdcAtoms);
        const pay = Number(q.inAmount) / 10 ** m!.decimals;
        const costUsd = pay * m!.priceUsd;
        const overPct = (costUsd / billUsd - 1) * 100;
        const impactPct = Number(q.priceImpactPct) * 100;
        const reasons: string[] = [];
        let verdict: Option["verdict"] = "ok";
        const flag = (v: "warn" | "block", why: string) => {
          reasons.push(why);
          if (v === "block" || verdict === "ok") verdict = v;
        };

        if (BigInt(q.inAmount) > h.atoms) flag("block", `You hold ${fmt(Number(h.atoms) / 10 ** m!.decimals)} ${m!.symbol}, the bill needs ${fmt(pay)}.`);
        if (m!.liquidityUsd < 10_000) flag("block", `Only ${usdFmt(m!.liquidityUsd)} of liquidity across its pools. Too thin to swap safely.`);
        else if (m!.liquidityUsd < 100_000) flag("warn", `Thin market: ${usdFmt(m!.liquidityUsd)} of liquidity.`);
        if (overPct > 3) flag("block", `The swap would cost ${overPct.toFixed(1)}% more than CoinGecko's market price.`);
        else if (overPct > 1) flag("warn", `The swap costs ${overPct.toFixed(1)}% more than CoinGecko's market price.`);
        if (impactPct > 2) flag("block", `Paying with it would move its price by ${impactPct.toFixed(2)}%.`);
        if (!reasons.length) reasons.push(overPct <= 0.05 ? "At CoinGecko's market price." : `${overPct.toFixed(2)}% over CoinGecko's market price.`);

        return { ...base, payAtoms: q.inAmount, pay, costUsd, overPct, impactPct, route: [...new Set(q.routePlan.map((r) => r.swapInfo.label))], verdict, reasons };
      } catch {
        return {
          ...base, payAtoms: "0", pay: 0, costUsd: 0, overPct: 0, impactPct: 0, route: [],
          verdict: "block", reasons: ["Jupiter found no swap route to USDC."],
        };
      }
    }),
  );

  const rank = { ok: 0, warn: 1, block: 2 };
  return [...priced, ...unpriced].sort((a, b) => rank[a.verdict] - rank[b.verdict] || a.overPct - b.overPct);
}

function usd(h: Holding, price: number) {
  return (Number(h.atoms) / 10 ** h.decimals) * price;
}
const short = (s: string) => `${s.slice(0, 4)}…${s.slice(-4)}`;
export const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: n < 1 ? 6 : 2 });
const usdFmt = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
