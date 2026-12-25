import type { Payee } from "@/shared/analysis";

/**
 * Reads who was paid from a bank narration, as the bank printed it: the person or business, the UPI id (banks mask
 * part of it), the payment app or bank, and the note. Deterministic and display-only: the merchant key that rules and
 * corrections hang on (merchant.ts) is not changed by this, so nothing you taught the app is lost.
 */
export function readPayee(raw: string): Payee | null {
  const s = raw.replace(/\s+/g, " ").trim();
  if (!s) return null;
  return upiHdfc(s) ?? upiSlash(s) ?? bankTransfer(s) ?? autoDebit(s) ?? card(s) ?? refSlash(s);
}

/** HDFC: UPI-NAME-HANDLE-IFSC-REFERENCE-NOTE. PDF line wraps add spaces, and the handle may be partly masked. */
function upiHdfc(s: string): Payee | null {
  if (!/^UPI ?-/i.test(s)) return null;
  const parts = s.split("-").map((p) => p.trim());
  // The name runs until the handle starts: a part with "@", or the masked "****" that begins one.
  const at = parts.findIndex((p, i) => i > 0 && (p.includes("@") || p.startsWith("*")));
  const nameParts = parts.slice(1, at < 0 ? 2 : at);
  // A masked handle can itself contain "-": it ends at the first part with "@" (or is just the masked part).
  const withAt = at < 0 ? -1 : parts.findIndex((p, i) => i >= at && p.includes("@"));
  const h = withAt < 0 ? at : withAt;
  const handle = at >= 0 ? parts.slice(at, h + 1).join("-").replace(/\s/g, "") : null;
  const rest = h >= 0 ? parts.slice(h + 1) : parts.slice(2);
  const ifsc = rest.find((p) => /^[A-Z]{4}0[A-Z0-9 ]{5,7}$/i.test(p)) ?? null;
  const note = rest.length > 2 ? rest.slice(2).join("-") : null;
  return payee(nameParts.join("-"), "UPI", handle, ifsc, note);
}

/** ICICI and others: UPI/REFERENCE/NAME/HANDLE/NOTE (sometimes UPI/DR/REFERENCE/...). */
function upiSlash(s: string): Payee | null {
  if (!/^(TO TRANSFER-|BY TRANSFER-)?UPI\//i.test(s)) return null;
  const parts = s.replace(/^(TO|BY) TRANSFER-/i, "").split("/").map((p) => p.trim());
  const at = parts.findIndex((p) => p.includes("@"));
  const name = parts.slice(1, at < 0 ? parts.length : at).filter((p) => !/^(DR|CR|P2[AM])$/i.test(p) && !/^\d+$/.test(p)).join(" ");
  return payee(name, "UPI", at >= 0 ? parts[at] : null, null, at >= 0 ? parts.slice(at + 1).join("/") : null);
}

/** HDFC: NEFT DR-IFSC-NAME-..., IMPS-REFERENCE-NAME-BANK-..., RTGS CR-IFSC-NAME-... */
function bankTransfer(s: string): Payee | null {
  const m = s.match(/^(NEFT|IMPS|RTGS)( ?(DR|CR))? ?-(.*)$/i);
  if (!m) return null;
  const parts = m[4].split("-").map((p) => p.trim());
  const channel = m[1].toUpperCase() as Payee["channel"];
  const ifsc = parts.find((p) => /^[A-Z]{4}0[A-Z0-9]{6}$/i.test(p)) ?? null;
  const name = parts.find((p, i) => i > 0 && /[A-Z]{2}/i.test(p) && p !== ifsc && !/^(NETBANK|MOBILE|XXXX\w*)/i.test(p)) ?? "";
  const note = channel === "IMPS" && parts.length > 4 ? parts.slice(4).join("-") : null;
  return payee(name, channel, null, ifsc, note);
}

/** ACH D- NAME-REFERENCE, NACH DR NAME ... (loans, policies, mutual funds). */
function autoDebit(s: string): Payee | null {
  const m = s.match(/^N?ACH ?(D|C|DR|CR)?-? ?(.+?)(-[A-Z0-9]*\d[A-Z0-9]*)?$/i);
  return m ? payee(m[2], "ACH", null, null, null) : null;
}

/** POS 416021XXXXXX1234 SHOP NAME, ECOM ..., ME DC SI ... */
function card(s: string): Payee | null {
  const m = s.match(/^(POS|ECOM|ME DC SI)\b ?(.*)$/i);
  if (!m) return null;
  return payee(m[2].replace(/\b\d{4,}[X*\d]*\b/gi, " "), "Card", null, null, null);
}

/** REFERENCE/NAME, as HDFC prints card bill payments ("…/ICICI BANK CREDIT CA"). */
function refSlash(s: string): Payee | null {
  const m = s.match(/^[A-Z0-9]{10,}\/(.+)$/i);
  return m ? payee(m[1], null, null, null, null) : null;
}

const GENERIC_NOTE = /^(UPI|PAY(MENT)?|NA|N\/A|NIL|NONE|NO ?REMARKS?|PAY TO|SENT (USING|FROM) .+|PAYMENT FROM .+|COLLECT|OK|\W*)$/i;

function payee(rawName: string, channel: Payee["channel"], handle: string | null, ifsc: string | null, rawNote: string | null): Payee | null {
  let name = rawName.replace(/\s+/g, " ").replace(/^[\s\-/.,]+|[\s\-/.,]+$/g, "");
  // A name glued to its UPI id ("RAVIKUMAR431OKAX"): keep the letters it starts with.
  const glued = name.match(/^([A-Z]{3,})\d+[A-Z]*$/i);
  if (glued) name = glued[1];
  if (!/[A-Z]{2}/i.test(name) || /^\d/.test(name) && !/[A-Z]{3}/i.test(name)) return null;
  const note = rawNote?.replace(/\s+/g, " ").trim() ?? "";
  return {
    name,
    channel,
    handle: handle && /@/.test(handle) ? handle : null,
    via: appOf(handle) ?? bankOf(ifsc),
    note: note && !GENERIC_NOTE.test(note) && note.toUpperCase() !== name.toUpperCase() && /[A-Z]{2}/i.test(note) ? note : null,
  };
}

const APPS: [RegExp, string][] = [
  [/@ok(axis|hdfcbank|icici|sbi)$/i, "Google Pay"],
  [/@(ybl|ibl|axl)$/i, "PhonePe"],
  [/@(paytm|pt(yes|hdfc|axis|sbi))$/i, "Paytm"],
  [/@apl$/i, "Amazon Pay"],
  [/@(waicici|wahdfcbank|waaxis|wasbi)$/i, "WhatsApp Pay"],
  [/@(super|superyes)$/i, "super.money"],
  [/@(fam|fampay)$/i, "FamPay"],
  [/@(cred|axisb)$/i, "CRED"],
];

const BANKS: Record<string, string> = {
  HDFC: "HDFC Bank", ICIC: "ICICI Bank", SBIN: "SBI", UTIB: "Axis Bank", KKBK: "Kotak", YESB: "Yes Bank", PUNB: "PNB",
  BARB: "Bank of Baroda", UBIN: "Union Bank", IDIB: "Indian Bank", CNRB: "Canara Bank", IDFB: "IDFC First", INDB: "IndusInd",
  FDRL: "Federal Bank", PYTM: "Paytm Payments Bank", AIRP: "Airtel Payments Bank", BKID: "Bank of India", MAHB: "Bank of Maharashtra",
  IOBA: "Indian Overseas Bank", CBIN: "Central Bank", AUBL: "AU Bank", ESFB: "Equitas", RATN: "RBL Bank", DBSS: "DBS", JAKA: "J&K Bank",
};

const appOf = (handle: string | null) => (handle ? APPS.find(([re]) => re.test(handle))?.[1] ?? null : null);
const bankOf = (ifsc: string | null) => (ifsc ? BANKS[ifsc.slice(0, 4).toUpperCase()] ?? null : null);
