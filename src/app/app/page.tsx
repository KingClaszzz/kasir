"use client";

import { Shop, useStored } from "@/lib/store";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Bills from "./bills";
import Products from "./products";
import Register from "./register";
import Sales from "./sales";
import Settings, { Setup } from "./settings";
import WalletChip from "./wallet";

const TABS = { register: "Register", sales: "Sales", bills: "Bills", products: "Products", settings: "Settings" } as const;
type Tab = keyof typeof TABS;

function Console() {
  const shop = useStored<Shop | null>("shop", null);
  const sp = useSearchParams();
  const t = sp.get("tab") ?? "";
  const tab = (Object.hasOwn(TABS, t) ? t : "register") as Tab;

  if (!shop) return <Setup />;

  return (
    <>
      <div className="app-head">
        <h1>{shop.name}</h1>
        <div className="row-actions">
          <WalletChip shop={shop} />
          <span className="chip">{shop.currency.toUpperCase()}</span>
        </div>
      </div>
      {shop.demo && (
        <p className="notice" role="note">
          This shop uses a demo address. Nobody holds its key, so real payments to it are lost. Try the register and dry runs, then <Link href="/app?tab=settings">set your own wallet</Link>.
        </p>
      )}
      <nav className="tabs" aria-label="Register sections">
        {(Object.keys(TABS) as Tab[]).map((k) => (
          <Link key={k} href={`/app?tab=${k}`} aria-current={tab === k ? "page" : undefined}>{TABS[k]}</Link>
        ))}
      </nav>
      <div className="screen">
        {tab === "register" && <Register shop={shop} />}
        {tab === "sales" && <Sales shop={shop} />}
        {tab === "bills" && <Bills />}
        {tab === "products" && <Products shop={shop} />}
        {tab === "settings" && <Settings shop={shop} />}
      </div>
    </>
  );
}

export default function Page() {
  return <Suspense fallback={<div className="skel" style={{ height: 400, marginTop: 40 }} />}><Console /></Suspense>;
}
