"use client";

import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";

export const RPC = process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.mainnet-beta.solana.com";

// Wallet Standard picks up Phantom, Solflare, Backpack and the rest without per-wallet adapters.
export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ConnectionProvider endpoint={RPC}>
      <WalletProvider wallets={[]} autoConnect>{children}</WalletProvider>
    </ConnectionProvider>
  );
}
