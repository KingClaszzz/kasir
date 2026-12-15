import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

// The nav's receipt mark: an ink slip with a torn, scalloped bottom edge.
export default function Icon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#f3efff" }}>
        <div style={{ position: "relative", display: "flex", width: 260, height: 320, background: "#3c315b", borderRadius: "48px 48px 16px 16px" }}>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: -18, display: "flex", justifyContent: "space-around" }}>
            {[0, 1, 2, 3, 4].map((i) => <div key={i} style={{ width: 36, height: 36, borderRadius: 18, background: "#f3efff" }} />)}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
