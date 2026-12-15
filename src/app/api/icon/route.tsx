import { ImageResponse } from "next/og";

// The square card a wallet or Blink shows for a bill.
export function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const label = (p.get("label") ?? "Kasir").slice(0, 40);
  const price = (p.get("price") ?? "").slice(0, 30);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f3efff", color: "#3c315b", padding: 64 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 40, fontWeight: 600 }}>
          <div style={{ width: 36, height: 44, background: "#3c315b", borderRadius: 8 }} />
          kasir
        </div>
        <div style={{ display: "flex", flexDirection: "column", background: "#fffdf8", borderRadius: 32, padding: "48px 48px" }}>
          <span style={{ fontSize: 40, color: "#5a5075" }}>{label}</span>
          <span style={{ fontSize: 104, fontWeight: 700, letterSpacing: -4, marginTop: 8 }}>{price}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28 }}>
          <span>Pay with any token. Shop gets USDC.</span>
          <span style={{ color: "#6b6480" }}>Data by CoinGecko API</span>
        </div>
      </div>
    ),
    { width: 800, height: 800 },
  );
}
