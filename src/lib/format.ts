// Formatting shared by server and browser code.
export function fiat(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat(currency === "idr" ? "id-ID" : "en-US", { style: "currency", currency: currency.toUpperCase(), minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${amount.toLocaleString("en-US")} ${currency.toUpperCase()}`;
  }
}

export const num = (n: number, max = 6) => n.toLocaleString("en-US", { maximumFractionDigits: n >= 1000 ? 0 : n >= 1 ? 2 : max });
export const usdShort = (n: number) => "$" + n.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 });
export const short = (s: string) => `${s.slice(0, 4)}…${s.slice(-4)}`;
export const usdcFmt = (n: number) => n.toFixed(6).replace(/0{1,4}$/, "");
