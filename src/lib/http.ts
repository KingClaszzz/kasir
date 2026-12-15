// Headers Solana Actions (Blinks) and Solana Pay wallets expect.
export const ACTION_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Action-Version, X-Blockchain-Ids",
  "Access-Control-Expose-Headers": "X-Action-Version, X-Blockchain-Ids",
  "X-Action-Version": "2.4",
  "X-Blockchain-Ids": "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
};

export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: ACTION_HEADERS });

export function fail(e: unknown, status = 400) {
  const msg = e instanceof Error ? e.message : String(e);
  if (/429|Too Many Requests/i.test(msg)) return json({ message: "The Solana RPC is rate limiting right now. Try again in a few seconds." }, 503);
  return json({ message: msg }, status);
}

export function origin(req: Request) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, "");
  const h = req.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
