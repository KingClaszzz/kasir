// Thin CoinGecko API client with a short in-memory cache (Demo plan: 30 calls/min).
const KEY = process.env.COINGECKO_API_KEY ?? "";
const PRO = process.env.COINGECKO_PLAN === "pro";
const BASE = PRO ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
const HEADER = PRO ? "x-cg-pro-api-key" : "x-cg-demo-api-key";

const cache = new Map<string, { at: number; data: unknown }>();
const TTL = 60_000;

async function cg<T>(path: string): Promise<T> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < TTL) return hit.data as T;
  const res = await fetch(BASE + path, { headers: { accept: "application/json", [HEADER]: KEY } });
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

export async function supportedCurrencies(): Promise<string[]> {
  return cg<string[]>("/simple/supported_vs_currencies");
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
  for (let i = 0; i < mints.length; i += 30) {
    const chunk = mints.slice(i, i + 30);
    const r = await cg<MultiResp>(`/onchain/networks/solana/tokens/multi/${chunk.join(",")}`);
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

export type Info = {
  image: string | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  gtScore: number | null;
  holders: number | null;
  top10Pct: number | null;
};

type InfoResp = {
  data: {
    attributes: {
      image_url: string | null;
      mint_authority: string | null;
      freeze_authority: string | null;
      gt_score: number | null;
      holders?: { count: number | null; distribution_percentage?: { top_10?: string | number | null } } | null;
    };
  };
};

// Token security and holder data for one Solana mint.
export async function info(mint: string): Promise<Info> {
  const r = await cg<InfoResp>(`/onchain/networks/solana/tokens/${mint}/info`);
  const a = r.data.attributes;
  const top10 = a.holders?.distribution_percentage?.top_10;
  return {
    image: a.image_url && a.image_url !== "missing.png" ? a.image_url : null,
    mintAuthority: normAuth(a.mint_authority),
    freezeAuthority: normAuth(a.freeze_authority),
    gtScore: a.gt_score ?? null,
    holders: a.holders?.count ?? null,
    top10Pct: top10 == null ? null : Number(top10),
  };
}

function normAuth(v: string | null): string | null {
  if (!v || v === "no" || v === "null") return null;
  return v;
}
