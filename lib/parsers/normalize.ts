export type TxnType =
  | "upi" | "card" | "neft" | "imps" | "rtgs" | "atm" | "emi" | "autodebit" | "interest" | "fee" | "cheque" | "other";

const TYPE_RULES: [RegExp, TxnType][] = [
  [/\bUPI\b|^UPI[\/-]/i, "upi"],
  [/\bNEFT\b/i, "neft"],
  [/\bIMPS\b/i, "imps"],
  [/\bRTGS\b/i, "rtgs"],
  [/\b(ATW|ATM|NWD|CASH WDL|CASH WITHDRAWAL)\b/i, "atm"],
  [/\bEMI\b/i, "emi"],
  [/\b(ACH|NACH|ECS|SI|AUTOPAY|AUTO DEBIT|MANDATE)\b/i, "autodebit"],
  [/\b(INT\.?PD|INTEREST|INT CREDIT|SB INT)\b/i, "interest"],
  [/\b(CHRG|CHARGES?|FEE|GST|PENALTY|LATE FEE|ANNUAL FEE|MARKUP)\b/i, "fee"],
  [/\b(POS|ECOM|CARD|VISA|MASTERCARD|RUPAY)\b/i, "card"],
  [/\b(CHQ|CHEQUE|CLG)\b/i, "cheque"],
];

export function detectTxnType(description: string): TxnType {
  for (const [re, type] of TYPE_RULES) if (re.test(description)) return type;
  return "other";
}

const NOISE = /\b(UPI|NEFT|IMPS|RTGS|POS|ECOM|ACH|NACH|ECS|ATW|NWD|TXN|REF|NO|PAYMENT|TO|FROM|BY|TRANSFER|TRF|DR|CR|P2M|P2A|COLLECT|PAY|INB|CMS|INFT)\b/g;

/**
 * Produces a stable, comparable description: uppercase, without UPI handles, reference numbers,
 * dates, bank prefixes and punctuation. "UPI/412345678901/SWIGGY/swiggy@icici/Payment" → "SWIGGY".
 */
export function cleanDescription(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[A-Z0-9._]+@[A-Z0-9.]+/g, " ") // UPI ids, emails
    .replace(/\b\d{2}[\/-]\d{2}[\/-]\d{2,4}\b/g, " ") // dates
    .replace(/\b[A-Z]*\d[A-Z\d]{5,}\b/g, " ") // long refs mixing digits
    .replace(/\d+/g, " ")
    .replace(/[^A-Z&' ]+/g, " ")
    .replace(NOISE, " ")
    .replace(/\b[A-Z]\b/g, " ") // stray letters left from "ACH D-", "P2A"
    .replace(/\s+/g, " ")
    .trim();
}
