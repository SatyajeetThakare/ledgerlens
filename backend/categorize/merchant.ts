import { SEED_RULES } from "./rules";

const FILLER = /\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC|PVT|PRIVATE|LTD|LIMITED|LLP|INC|INDIA|IND|MUMBAI|BANGALORE|BENGALURU|DELHI|PUNE|HYDERABAD|CHENNAI|KOLKATA|GURGAON|NOIDA|WWW|COM|IN|ONLINE|AUTOPAY|MANDATE|PURCHASE)\b/g;
const TRAILING_BANK = /\s+(HDFC|ICICI|SBI|AXIS|KOTAK|YES|IDFC|PNB|CANARA|FEDERAL|INDUSIND|STATE)( FIRST)? BANK$/;

/**
 * A stable merchant name from a cleaned narration. Deterministic on purpose: the same shop must get the same name
 * in every statement, or repeats, corrections and yearly payments would not line up.
 */
export function merchantName(clean: string): string {
  const known = SEED_RULES.find((r) => r.merchant && r.pattern.test(clean));
  if (known) return known.merchant!;
  const words = clean.replace(FILLER, " ").replace(/\s+/g, " ").trim().replace(TRAILING_BANK, "").split(" ");
  const unique = words.filter((w, i) => w && words.indexOf(w) === i).slice(0, 4);
  return unique.map((w) => (w.length <= 3 && !/[AEIOU]/.test(w) ? w : w[0] + w.slice(1).toLowerCase())).join(" ") || "Unnamed payment";
}
