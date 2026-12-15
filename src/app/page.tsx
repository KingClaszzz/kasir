import Link from "next/link";
import { BigLogo, HeroStage, LiveDemo, Reveal, TiltCard, WaysVisual } from "./landing";

export default function Home() {
  return (
    <>
      <Reveal />
      <section className="hero">
        <div className="hero-copy">
          <h1>Price in Rupiah. Get paid in USDC.</h1>
          <p>Customers pay with any token. You get the exact bill in USDC.</p>
          <div className="row-actions">
            <Link className="btn" href="/app">Open the register</Link>
            <a className="btn soft" href="#demo">Watch a payment</a>
          </div>
        </div>
        <HeroStage />
      </section>

      <section className="section" id="demo">
        <div className="section-head" data-reveal>
          <h2>Watch a real bill get paid.</h2>
          <p>A real payment, simulated on live Solana state. No funds move.</p>
        </div>
        <div data-reveal><LiveDemo /></div>
      </section>

      <section className="section" id="checks">
        <div className="section-head" data-reveal>
          <h2>Checked before anyone signs.</h2>
          <p>Every token is priced for the bill against CoinGecko market data.</p>
        </div>
        <div className="stack" data-stagger>
          <TiltCard className="lav">
            <span className="fig">30 min</span>
            <h3>Rate lock</h3>
            <p>Fixed to USDC at CoinGecko&apos;s rate.</p>
          </TiltCard>
          <TiltCard>
            <span className="fig">3%</span>
            <h3>Fair price</h3>
            <p>Over 3% above market is refused.</p>
          </TiltCard>
          <TiltCard>
            <span className="fig">$10k</span>
            <h3>Real liquidity</h3>
            <p>Thinner pools are refused.</p>
          </TiltCard>
          <TiltCard>
            <span className="fig">1 tx</span>
            <h3>Exact settlement</h3>
            <p>The exact USDC lands in your wallet.</p>
          </TiltCard>
        </div>
      </section>

      <section className="section" id="ways">
        <div className="section-head" data-reveal>
          <h2>Three ways to get paid.</h2>
        </div>
        <WaysVisual />
      </section>

      <section className="night on-night">
        <div className="night-head">
          <BigLogo />
          <h2>Your shop. Your keys.</h2>
          <Link className="btn soft" href="/app">Open the register</Link>
        </div>
        <ul>
          <li><strong>Nothing held in between</strong><span>Funds go from their wallet straight to yours.</span></li>
          <li><strong>No database</strong><span>A bill lives in its link. Sales are read from the chain.</span></li>
          <li><strong>Open source</strong><span>Every check is in the code. <a href="https://github.com/KingClaszzz/kasir">Read it on GitHub</a>.</span></li>
        </ul>
      </section>
    </>
  );
}
