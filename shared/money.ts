/** Formats minor units for display, e.g. -123456 → "-₹1,234.56". Safe to use on server and client. */
export function formatMoney(minor: number, currency = "INR"): string {
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(minor / 100);
}
