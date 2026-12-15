import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kasir",
    short_name: "Kasir",
    description: "Price in Rupiah, get paid in USDC on Solana.",
    start_url: "/app",
    display: "standalone",
    background_color: "#f3efff",
    theme_color: "#f3efff",
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" }],
  };
}
