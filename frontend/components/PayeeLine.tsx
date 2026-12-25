import type { Payee } from "@/shared/analysis";

/**
 * Who a payment went to, as the bank printed it, and under it how it was paid: UPI, NEFT, card or auto-debit, the
 * app or bank, the UPI id and the note on the payment. Falls back to the merchant name when the narration names no one.
 */
export function PayeeLine({ payee, fallback, description, extra }: { payee: Payee | null; fallback: string; description: string; extra?: string }) {
  const how = [payee?.channel, payee?.via, payee?.handle].filter(Boolean).join(" · ");
  return (
    <span className="block min-w-0">
      <span className="block truncate text-sm font-medium" title={description}>{payee?.name ?? fallback}</span>
      <span className="block truncate text-xs text-zinc-500" title={description}>
        {[extra, how].filter(Boolean).join(" · ") || description || "No description in the statement"}
      </span>
      {payee?.note && <span className="mt-0.5 block truncate text-xs text-sky-300/90">“{payee.note}”</span>}
    </span>
  );
}
