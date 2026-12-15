"use client";

import { useSyncExternalStore } from "react";

// Shop settings, catalog and bills live in this browser only. Payments live on chain.
// demo: the wallet is a random address whose key was never kept, for trying the flow only.
export type Shop = { name: string; wallet: string; currency: string; quiet?: boolean; demo?: boolean };
export type Product = { id: string; name: string; price: number };
export type SavedBill = { qs: string; label: string; amount: number; cur: string; usdc: number; t: number; paid?: string };

const listeners = new Set<() => void>();
const cache = new Map<string, unknown>();

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  if (!cache.has(key)) {
    try {
      cache.set(key, JSON.parse(localStorage.getItem(`kasir:${key}`) ?? "null") ?? fallback);
    } catch {
      cache.set(key, fallback);
    }
  }
  return cache.get(key) as T;
}

export function write<T>(key: string, value: T) {
  cache.set(key, value);
  localStorage.setItem(`kasir:${key}`, JSON.stringify(value));
  listeners.forEach((l) => l());
}

export function useStored<T>(key: string, fallback: T): T {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => read(key, fallback),
    () => fallback,
  );
}

export const SAMPLE_MENU: Product[] = [
  { id: "1", name: "Kopi susu", price: 18000 },
  { id: "2", name: "Es teh manis", price: 8000 },
  { id: "3", name: "Americano", price: 22000 },
  { id: "4", name: "Roti bakar", price: 20000 },
  { id: "5", name: "Pisang goreng", price: 15000 },
  { id: "6", name: "Nasi goreng", price: 32000 },
];

// True only after hydration: for things the server can't know, like installed wallets.
export const useMounted = () => useSyncExternalStore(() => () => {}, () => true, () => false);
