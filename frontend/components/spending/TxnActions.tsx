"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CategoryKind } from "@/shared/analysis";

export type CategoryOption = { id: number; name: string; kind: CategoryKind };
type Props = { id: number; merchant: string; categoryId: number | null; excluded: boolean; categories: CategoryOption[]; compact?: boolean };

const KIND_LABEL: Record<CategoryKind, string> = { expense: "Spending", income: "Money in", transfer: "Not spending: transfers", investment: "Not spending: investments" };

/** Change a payment's category (for this one or every payment to the merchant) or leave it out of your spending. */
export function TxnActions({ id, merchant, categoryId, excluded, categories, compact }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [always, setAlways] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function patch(body: object) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/transactions/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    setBusy(false);
    if (!res.ok) return setError("Could not save.");
    router.refresh();
  }

  const kinds = (["expense", "income", "transfer", "investment"] as const).filter((k) => categories.some((c) => c.kind === k));
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <select aria-label={`Category for ${merchant}`} disabled={busy} value={categoryId ?? ""}
        onChange={(e) => e.target.value && patch({ categoryId: Number(e.target.value), always })}
        className="max-w-48 rounded-md border border-zinc-300 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900">
        <option value="" disabled>Choose a category…</option>
        {kinds.map((k) => (
          <optgroup key={k} label={KIND_LABEL[k]}>
            {categories.filter((c) => c.kind === k).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </optgroup>
        ))}
      </select>
      <label className="flex items-center gap-1 text-zinc-600 dark:text-zinc-400" title={`Remember this for every ${merchant} payment, now and in future imports`}>
        <input type="checkbox" checked={always} onChange={(e) => setAlways(e.target.checked)} />
        {compact ? "all" : `all ${merchant}`}
      </label>
      <button type="button" disabled={busy} onClick={() => patch({ excluded: !excluded })}
        className="rounded-md border border-zinc-300 px-2 py-1 text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800">
        {excluded ? "Include" : "Exclude"}
      </button>
      {error && <span className="text-red-600">{error}</span>}
    </div>
  );
}
