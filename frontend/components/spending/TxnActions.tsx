"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { CategoryKind } from "@/shared/analysis";
import { CategoryIcon, UiIcon } from "../icons";
import b from "./board.module.css";

export type CategoryOption = { id: number; name: string; kind: CategoryKind };
type Props = { id: number; merchant: string; categoryId: number | null; excluded: boolean; categories: CategoryOption[] };

const KINDS: [CategoryKind, string][] = [["expense", "Spending"], ["income", "Money in"], ["transfer", "Transfers (not spending)"], ["investment", "Investments (not spending)"]];

/** Change a payment's category from an icon picker, or leave it out of your spending. */
export function TxnActions({ id, merchant, categoryId, excluded, categories }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = categories.find((c) => c.id === categoryId);

  async function patch(body: object) {
    setBusy(true);
    setError(null);
    const ok = await fetch(`/api/transactions/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then((r) => r.ok, () => false);
    setBusy(false);
    if (!ok) return setError("Could not save. Try again.");
    setOpen(false);
    router.refresh();
  }

  return (
    <div className="flex items-center gap-1.5 text-xs">
      <button type="button" disabled={busy} onClick={() => setOpen(true)} aria-label={`Change category for ${merchant}`}
        className="flex items-center gap-2 rounded-full border border-zinc-700 py-1.5 pr-3 pl-2 text-zinc-300 transition-colors hover:border-emerald-400 hover:text-white disabled:opacity-50">
        <CategoryIcon name={current?.name ?? ""} glow className="h-4 w-4" />{current?.name ?? "Choose category"}
      </button>
      <button type="button" disabled={busy} onClick={() => patch({ excluded: !excluded })}
        aria-label={excluded ? `Count ${merchant} as spending again` : `Exclude ${merchant} from spending`} title={excluded ? "Count it again" : "Exclude from spending"}
        className="rounded-full p-1.5 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-white disabled:opacity-50">
        <UiIcon name={excluded ? "show" : "hide"} className="h-4 w-4" />
      </button>
      {error && !open && <span role="alert" className="text-red-400">{error}</span>}
      {open && <Picker merchant={merchant} categoryId={categoryId} categories={categories} busy={busy} error={error} onClose={() => setOpen(false)} onPick={(c, always) => patch({ categoryId: c, always })} />}
    </div>
  );
}

function Picker({ merchant, categoryId, categories, busy, error, onClose, onPick }: {
  merchant: string; categoryId: number | null; categories: CategoryOption[]; busy: boolean; error: string | null; onClose: () => void; onPick: (id: number, always: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [always, setAlways] = useState(true);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current?.close()} aria-label={`Category for ${merchant}`}
      className={`${b.dialog} m-auto w-[min(44rem,calc(100vw-2rem))] rounded-3xl border border-zinc-700 bg-zinc-900 p-0 text-zinc-100 shadow-2xl`}>
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0"><p className="text-xs text-zinc-500">What was this for?</p><h2 className="truncate text-lg font-semibold">{merchant}</h2></div>
          <button type="button" onClick={() => ref.current?.close()} className="rounded-full px-3 py-1 text-sm text-zinc-400 hover:bg-zinc-800 hover:text-white">Close</button>
        </div>
        <label className="mt-4 flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-zinc-950/60 px-4 py-3 text-sm">
          <span>Remember for every {merchant} payment</span>
          <input type="checkbox" role="switch" checked={always} onChange={(e) => setAlways(e.target.checked)} className="peer sr-only" />
          <span aria-hidden className="relative h-6 w-11 shrink-0 rounded-full bg-zinc-700 transition-colors peer-checked:bg-emerald-500 peer-focus-visible:ring-2 peer-focus-visible:ring-white after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
        </label>
        {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
        {KINDS.map(([kind, label]) => (
          <section key={kind} className="mt-5">
            <h3 className="mb-2 text-xs text-zinc-500">{label}</h3>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {categories.filter((c) => c.kind === kind).map((c) => (
                <button key={c.id} type="button" disabled={busy} aria-pressed={c.id === categoryId} onClick={() => onPick(c.id, always)}
                  className={`${b.tile} flex flex-col items-center gap-2 rounded-2xl px-1 py-3 text-center text-[11px] leading-tight hover:bg-zinc-800 disabled:opacity-50 ${c.id === categoryId ? "bg-zinc-800 ring-1 ring-emerald-400" : ""}`}>
                  <CategoryIcon name={c.name} glow className="h-8 w-8" />{c.name}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </dialog>
  );
}
