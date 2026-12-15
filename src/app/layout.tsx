import type { Metadata } from "next";
import { IBM_Plex_Mono, Instrument_Sans } from "next/font/google";
import Nav from "./nav";
import Providers from "./providers";
import "./globals.css";

const sans = Instrument_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sans" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex-mono" });

export const metadata: Metadata = {
  title: "Kasir: price in Rupiah, get paid in USDC",
  description: "A Solana register for small shops. Price in your own currency, let customers pay with any token they hold, and receive the exact bill in USDC.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <Providers>
          <div className="container">
            <Nav />
            <main>{children}</main>
            <footer className="foot">
              <span>Data by <a href="https://www.coingecko.com/en/api">CoinGecko API</a>. Swaps by Jupiter on Solana.</span>
              <a href="https://github.com/KingClaszzz/kasir">Source on GitHub</a>
            </footer>
          </div>
        </Providers>
      </body>
    </html>
  );
}
