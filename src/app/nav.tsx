"use client";

import Logo3D from "@/components/Logo3D";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Nav() {
  const path = usePathname();
  const home = path === "/";
  return (
    <header className="nav">
      <Link href="/" className="word" aria-label="Kasir home"><Logo3D />kasir</Link>
      <nav className="nav-links" aria-label="Main">
        {home && <a className="opt" href="#demo">Watch a payment</a>}
        {home && <a className="opt" href="#checks">Checks</a>}
        {home && <a className="opt" href="#ways">Ways to get paid</a>}
        {!home && <Link href="/" className="opt">Home</Link>}
        {(home || path.startsWith("/bill")) && <Link href="/app" className="btn sm">Open the register</Link>}
      </nav>
    </header>
  );
}
