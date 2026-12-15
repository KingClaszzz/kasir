import { markets, usdcIn } from "@/lib/coingecko";
import { fail, json } from "@/lib/http";
import { connection, holdings, USDC, WSOL } from "@/lib/solana";
import { PublicKey } from "@solana/web3.js";

// What a wallet holds, valued at CoinGecko prices, largest first. Dust and unpriced tokens are only counted.
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const wallet = new PublicKey(url.searchParams.get("wallet") ?? "");
    const cur = url.searchParams.get("cur") ?? "idr";
    const [lamports, hold, rate] = await Promise.all([connection.getBalance(wallet), holdings(wallet.toBase58()), usdcIn(cur)]);
    const tokens = [
      { mint: WSOL, amount: lamports / 1e9 },
      ...hold.filter((h) => h.mint !== WSOL).map((h) => ({ mint: h.mint, amount: Number(h.atoms) / 10 ** h.decimals })),
    ].sort((a, b) => Number(b.mint === USDC) - Number(a.mint === USDC)).slice(0, 90); // same cap as the pay checks
    const mkt = await markets(tokens.map((t) => t.mint));
    const rows = tokens
      .map((t) => {
        const m = mkt.get(t.mint);
        const usd = t.amount * (t.mint === USDC ? 1 : m?.priceUsd ?? 0);
        return { mint: t.mint, symbol: m?.symbol ?? null, amount: t.amount, usd };
      })
      .sort((a, b) => b.usd - a.usd);
    const shown = rows.filter((r) => r.usd >= 0.01 || r.mint === WSOL || r.mint === USDC);
    const totalUsd = rows.reduce((s, r) => s + r.usd, 0);
    return json({ wallet: wallet.toBase58(), rows: shown.slice(0, 8), hidden: rows.length - Math.min(shown.length, 8), totalUsd, totalFiat: totalUsd * rate });
  } catch (e) {
    return fail(e);
  }
}
