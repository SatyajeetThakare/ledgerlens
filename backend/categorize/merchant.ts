import { SEED_RULES } from "./rules";

const FILLER = /\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC|PVT|PRIVATE|LTD|LIMITED|LLP|INC|INDIA|IND|MUMBAI|BANGALORE|BENGALURU|DELHI|PUNE|HYDERABAD|CHENNAI|KOLKATA|GURGAON|NOIDA|WWW|COM|IN|ONLINE|AUTOPAY|MANDATE|PURCHASE)\b/g;
const TRAILING_BANK = /\s+(HDFC|ICICI|SBI|AXIS|KOTAK|YES|IDFC|PNB|CANARA|FEDERAL|INDUSIND|STATE)( FIRST)? BANK$/;

/**
 * A stable merchant name from a cleaned narration. Deterministic on purpose: the same shop must get the same name
 * in every statement, or repeats, corrections and yearly payments would not line up.
 */
export function merchantName(clean: string, raw = ""): string {
  const known = SEED_RULES.find((r) => r.merchant && r.pattern.test(clean));
  if (known) return known.merchant!;
  const words = clean.replace(FILLER, " ").replace(/\s+/g, " ").trim().replace(TRAILING_BANK, "").split(" ");
  const unique = words.map((w) => restoreAmpersand(w, raw)).filter((w, i, all) => w && all.indexOf(w) === i).slice(0, 4);
  // A name with "&" (L&T, M&M) stays as the bank prints it.
  return unique.map((w) => (w.includes("&") || (w.length <= 3 && !/[AEIOU]/.test(w)) ? w : w[0] + w.slice(1).toLowerCase())).join(" ") || nameFromRaw(raw);
}

/**
 * The cleaner drops lone letters ("ACH D-"), which also cuts "L&TFINANCE" to "&TFINANCE" and "M&M" to "M&". The whole
 * word is taken back from the statement's own text, so the name reads as the bank printed it.
 */
function restoreAmpersand(word: string, raw: string): string {
  if (!word.includes("&")) return word;
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const whole = raw.toUpperCase().match(new RegExp(`[A-Z0-9]*${escaped}[A-Z0-9]*`))?.[0] ?? word;
  return whole.replace(/^&+|&+$/g, "");
}

/**
 * For narrations the cleaner empties because the name is glued to digits ("UPI-RAVIKUMAR431OKAX-..."): the letters
 * the payee part starts with. With no name at all, the last digits keep different payees apart, so a correction
 * to one is never applied to the others.
 */
function nameFromRaw(raw: string): string {
  const payee = raw.split(/[-/]/)[1]?.trim().match(/^[A-Z]{3,}/i)?.[0];
  if (payee) return payee.length <= 4 ? payee.toUpperCase() : payee[0].toUpperCase() + payee.slice(1).toLowerCase();
  const digits = raw.replace(/\D/g, "").slice(-4);
  return digits ? `No name (ref ${digits})` : "No description";
}
