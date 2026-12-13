"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import m from "./motion.module.css";

/**
 * Sends merchants that no rule knows to the local AI (Ollama on this Mac), one batch at a time, with progress.
 * Only cleaned merchant names and amounts go to it, never account numbers; it runs on localhost only.
 */
export function CategorizeRunner({ autoStart = false, onDone }: { autoStart?: boolean; onDone?: () => void }) {
  const router = useRouter();
  const [state, setState] = useState<{ phase: "idle" | "running" | "done" | "error"; total: number; remaining: number; message?: string }>({ phase: "idle", total: 0, remaining: 0 });
  const started = useRef(false);

  async function run() {
    const first = await fetch("/api/categorize").then((r) => r.json() as Promise<{ remaining: number }>);
    if (first.remaining === 0) {
      setState({ phase: "done", total: 0, remaining: 0 });
      return onDone?.();
    }
    setState({ phase: "running", total: first.remaining, remaining: first.remaining });
    for (;;) {
      const res = await fetch("/api/categorize", { method: "POST" });
      const body = await res.json();
      if (!res.ok) {
        setState((s) => ({ ...s, phase: "error", message: body.error }));
        break;
      }
      setState((s) => ({ ...s, remaining: body.remaining }));
      if (body.remaining === 0 || body.done === 0) {
        setState((s) => ({ ...s, phase: "done" }));
        break;
      }
    }
    router.refresh();
    onDone?.();
  }

  useEffect(() => {
    if (autoStart && !started.current) {
      started.current = true;
      void run();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  const pct = state.total ? Math.round(((state.total - state.remaining) / state.total) * 100) : 100;
  if (state.phase === "idle") {
    return (
      <button type="button" onClick={() => void run()} className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-sm text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
        Ask local AI to sort the rest
      </button>
    );
  }
  return (
    <div className="space-y-1.5 text-sm" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2">
          <span className={`inline-block h-2 w-2 rounded-full ${state.phase === "error" ? "bg-red-500" : "bg-emerald-500"} ${state.phase === "running" ? m.pulse : ""}`} />
          {state.phase === "running" && `Local AI is sorting merchants… ${state.total - state.remaining} of ${state.total}`}
          {state.phase === "done" && (state.total ? `Sorted ${state.total} merchant${state.total === 1 ? "" : "s"} on this Mac.` : "Every merchant already has a category.")}
          {state.phase === "error" && state.message}
        </span>
        <span className="text-xs text-zinc-500">qwen3 · localhost</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div className={`${m.fill} h-full rounded-full ${state.phase === "error" ? "bg-red-500" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
