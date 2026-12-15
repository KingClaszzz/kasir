// Thin CoinGecko API client with a short in-memory cache (Demo plan: 30 calls/min).
const KEY = (process.env.COINGECKO_API_KEY ?? "").trim().replace(/^["']|["']$/g, ""); // tolerate a pasted key with quotes or spaces
const PRO = process.env.COINGECKO_PLAN === "pro";
const BASE = PRO ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
const HEADER = PRO ? "x-cg-pro-api-key" : "x-cg-demo-api-key";

const cache = new Map<string, { at: number; data: unknown }>();
const TTL = 60_000;

async function cg<T>(path: string): Promise<T> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < TTL) return hit.data as T;
  const res = await fetch(BASE + path, { headers: { accept: "application/json", ...(KEY && { [HEADER]: KEY }) } });
  if (res.status === 401 || res.status === 403) throw new Error("CoinGecko refused the request: the server's COINGECKO_API_KEY is missing or invalid.");
  if (res.status === 429) throw new Error("CoinGecko rate limit reached. Try again in a minute.");
  if (!res.ok) throw new Error(`CoinGecko ${res.status} on ${path.split("?")[0]}`);
  const data = (await res.json()) as T;
  cache.set(path, { at: Date.now(), data });
  return data;
}

// How many units of `currency` one USDC is worth, e.g. 18433 for idr.
export async function usdcIn(currency: string): Promise<number> {
  const cur = currency.toLowerCase();
  const r = await cg<Record<string, Record<string, number>>>(`/simple/price?ids=usd-coin&vs_currencies=${cur}`);
  const v = r["usd-coin"]?.[cur];
  if (!v) throw new Error(`Unsupported currency: ${currency}`);
  return v;
}

// Hourly USDC price in `currency` over the last `days` (CoinGecko returns hourly up to 90 days).
export async function usdcHistory(currency: string, days: number): Promise<[number, number][]> {
  const r = await cg<{ prices: [number, number][] }>(`/coins/usd-coin/market_chart?vs_currency=${currency.toLowerCase()}&days=${days}`);
  return r.prices;
}

export function rateAt(history: [number, number][], ms: number): number | null {
  if (!history.length || ms < history[0][0] - 3_600_000) return null;
  let best = history[0];
  for (const p of history) if (Math.abs(p[0] - ms) < Math.abs(best[0] - ms)) best = p;
  return best[1];
}

export type Market = {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  priceUsd: number;
  liquidityUsd: number;
  volume24hUsd: number;
};

type MultiResp = {
  data: {
    attributes: {
      address: string;
      name: string;
      symbol: string;
      decimals: number;
      price_usd: string | null;
      total_reserve_in_usd: string | null;
      volume_usd: { h24: string | null };
    };
  }[];
};

// Onchain market data for up to 30 Solana mints in one call.
export async function markets(mints: string[]): Promise<Map<string, Market>> {
  const out = new Map<string, Market>();
  const chunks = Array.from({ length: Math.ceil(mints.length / 30) }, (_, i) => mints.slice(i * 30, i * 30 + 30));
  for (const r of await Promise.all(chunks.map((c) => cg<MultiResp>(`/onchain/networks/solana/tokens/multi/${c.join(",")}`)))) {
    for (const { attributes: a } of r.data) {
      out.set(a.address, {
        address: a.address,
        name: a.name,
        symbol: a.symbol,
        decimals: a.decimals,
        priceUsd: Number(a.price_usd ?? 0),
        liquidityUsd: Number(a.total_reserve_in_usd ?? 0),
        volume24hUsd: Number(a.volume_usd?.h24 ?? 0),
      });
    }
  }
  return out;
}

// Wallets that traded this token in its top pool recently, newest first.
export async function recentTraders(mint: string): Promise<string[]> {
  const pools = await cg<{ data: { attributes: { address: string } }[] }>(`/onchain/networks/solana/tokens/${mint}/pools`);
  const pool = pools.data[0]?.attributes.address;
  if (!pool) return [];
  const t = await cg<{ data: { attributes: { tx_from_address: string } }[] }>(`/onchain/networks/solana/pools/${pool}/trades`);
  return [...new Set(t.data.map((d) => d.attributes.tx_from_address))];
}
