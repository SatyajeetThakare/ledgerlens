"use client";

import { useEffect, useState } from "react";
import type { Note } from "@/backend/insights/notes";
import m from "./motion.module.css";

/**
 * A short note from the local AI (Ollama on this Mac). The numbers come from the app's own calculations; the AI only
 * words them, and a note with any number that is not in those facts is thrown away and the plain facts are shown.
 */
export function AiNote({ query, title = "In short" }: { query: Record<string, string>; title?: string }) {
  const [note, setNote] = useState<Note | null>(null);
  const [failed, setFailed] = useState(false);
  const qs = new URLSearchParams(query).toString();

  useEffect(() => {
    let live = true;
    setNote(null);
    setFailed(false);
    fetch(`/api/notes?${qs}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((n: Note | null) => live && (n ? setNote(n) : setFailed(true)))
      .catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [qs]);

  if (failed) return null;
  return (
    <section aria-live="polite" className="self-start rounded-xl border border-emerald-200/70 bg-gradient-to-br from-emerald-50 to-white p-4 dark:border-emerald-900/60 dark:from-emerald-950/40 dark:to-zinc-900">
      <header className="mb-1.5 flex items-center justify-between gap-3 text-xs">
        <span className="font-medium uppercase tracking-wide text-emerald-800 dark:text-emerald-300">{title}</span>
        <span className="flex items-center gap-1.5 text-zinc-500">
          <span className={`inline-block h-1.5 w-1.5 rounded-full ${note?.source === "facts" ? "bg-zinc-400" : "bg-emerald-500"} ${note ? "" : m.pulse}`} />
          {!note ? "Local AI is writing…" : note.source === "ai" ? "Local AI · checked against your numbers" : `Plain facts${note.reason ? ` · ${note.reason}` : ""}`}
        </span>
      </header>
      {note ? (
        <p className={`${m.rise} whitespace-pre-line text-sm leading-relaxed text-zinc-800 dark:text-zinc-200`}>{note.text}</p>
      ) : (
        <div className="space-y-2 py-1" aria-hidden>
          <div className={`${m.shimmer} h-3 w-11/12 rounded`} />
          <div className={`${m.shimmer} h-3 w-4/5 rounded`} />
          <div className={`${m.shimmer} h-3 w-2/3 rounded`} />
        </div>
      )}
    </section>
  );
}
