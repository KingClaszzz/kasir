import { ACTION_HEADERS } from "@/lib/http";

// Tells Blink clients which URLs on this site are Solana Actions.
export const GET = () =>
  Response.json({ rules: [{ pathPattern: "/api/pay**", apiPath: "/api/pay**" }] }, { headers: ACTION_HEADERS });

export const OPTIONS = GET;
