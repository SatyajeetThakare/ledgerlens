/** Formats minor units for display, e.g. -123456 → "-₹1,234.56". Safe to use on server and client. */
export function formatMoney(minor: number, currency = "INR"): string {
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(minor / 100);
}

/** Whole rupees for dashboards, e.g. 1234567 → "₹12,346". Exact paise stay in tables and tooltips. */
export function formatRupees(minor: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Math.round(minor / 100));
}
