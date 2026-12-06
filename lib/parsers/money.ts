/**
 * Parses an amount string from a bank statement into integer minor units (paise/cents).
 * Handles "1,23,456.78", "₹ 500", "INR 50.5", "(250.00)", "1,200.00 Dr", "-75". Returns null when empty.
 */
export function parseMoney(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  let s = String(input).trim();
  if (s === "" || s === "-" || s.toLowerCase() === "nan") return null;
  let sign = 1;
  if (/^\(.*\)$/.test(s)) {
    sign = -1;
    s = s.slice(1, -1);
  }
  const suffix = s.match(/\s*(dr|cr)\.?$/i);
  if (suffix) {
    if (suffix[1].toLowerCase() === "dr") sign *= -1;
    s = s.slice(0, suffix.index);
  }
  s = s.replace(/₹|inr|rs\.?|\$|,|\s/gi, "");
  if (s.startsWith("-")) {
    sign *= -1;
    s = s.slice(1);
  } else if (s.startsWith("+")) {
    s = s.slice(1);
  }
  if (!/^\d*\.?\d+$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const minor = Number(whole || "0") * 100 + Number((frac + "00").slice(0, 2));
  // Round a third decimal, if any, half away from zero.
  const extra = frac.length > 2 && Number(frac[2]) >= 5 ? 1 : 0;
  return sign * (minor + extra);
}

/** Formats minor units for display, e.g. -123456 → "-₹1,234.56". */
export function formatMoney(minor: number, currency = "INR"): string {
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(minor / 100);
}
