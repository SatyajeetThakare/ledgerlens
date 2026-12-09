"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { featureProgress, type Feature, type FeatureStatus, type Roadmap } from "@/shared/features";
import styles from "./FeatureBrewery.module.css";

const SEEN_KEY = "ledgerlens:feature-statuses";

const STATUS_LABEL: Record<FeatureStatus, string> = {
  shipped: "Shipped",
  brewing: "Brewing",
  next: "Up next",
  planned: "Planned",
  idea: "Idea",
};

const STATUS_CHIP: Record<FeatureStatus, string> = {
  shipped: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  brewing: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  next: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  planned: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400",
  idea: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
};

const CARD: Record<FeatureStatus, string> = {
  shipped: "border-emerald-500/40 bg-white dark:bg-zinc-900",
  brewing: "border-amber-500/60 bg-amber-50/60 dark:bg-amber-950/20",
  next: "border-dashed border-sky-500/50 bg-white dark:bg-zinc-900",
  planned: "border-zinc-200 bg-white/60 opacity-70 dark:border-zinc-800 dark:bg-zinc-900/60",
  idea: "border-dashed border-violet-400/50 bg-white/60 dark:bg-zinc-900/60",
};

/**
 * Animated roadmap: phases are pipes feeding the product core. Shipped features dock into the core one by one;
 * brewing features bubble with live task progress. Features that shipped since the last visit (remembered in
 * localStorage) are announced and glow.
 */
export function FeatureBrewery({ roadmap }: { roadmap: Roadmap }) {
  const { phases, features, counts, total, percentShipped } = roadmap;
  const shipped = features.filter((f) => f.status === "shipped");
  const justShipped = useJustShipped(features);

  return (
    <section className={`${styles.brewery} space-y-8`} aria-labelledby="brewery-title">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">Feature brewery</p>
          <h1 id="brewery-title" className="mt-1 text-2xl font-semibold">What LedgerLens is made of, and what is brewing</h1>
        </div>
        <ul className="flex flex-wrap gap-2 text-xs" aria-label="Feature counts">
          {(Object.keys(STATUS_LABEL) as FeatureStatus[]).map((s) => (
            <li key={s} className={`rounded-full px-2.5 py-1 font-medium ${STATUS_CHIP[s]}`}>
              {counts[s]} {STATUS_LABEL[s].toLowerCase()}
            </li>
          ))}
        </ul>
      </header>

      {justShipped.length > 0 && (
        <p role="status" className={`${styles.announce} rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm`}>
          Since your last visit, {justShipped.map((f) => f.name).join(", ")} joined LedgerLens.
        </p>
      )}

      {/* The product core: every shipped feature docks here. */}
      <div className={`${styles.core} rounded-2xl border border-emerald-500/30 bg-white p-5 dark:bg-zinc-900`}>
        <div className="flex flex-wrap items-center gap-5">
          <ProgressRing percent={percentShipped} />
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold">LedgerLens, live product</h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {counts.shipped} of {total} planned features are in the product.
            </p>
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Shipped features">
              {shipped.map((f, i) => (
                <li
                  key={f.id}
                  className={`${styles.chip} ${justShipped.includes(f) ? styles.chipNew : ""} rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-200`}
                  style={{ "--delay": `${300 + i * 140}ms` } as CSSProperties}
                >
                  {f.href ? <Link href={f.href}>{f.name}</Link> : f.name}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Phases: pipes feeding the core. */}
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        {phases.map((phase) => {
          const items = features.filter((f) => f.phase === phase.id && f.status !== "idea");
          const done = items.filter((f) => f.status === "shipped").length;
          const brewing = items.some((f) => f.status === "brewing");
          const fill = items.length ? Math.round((done / items.length) * 100) : 0;
          return (
            <div key={phase.id} className={styles.phase} style={{ "--fill": `${fill}%` } as CSSProperties}>
              <div className={`${styles.pipe} ${brewing ? styles.pipeBrewing : ""}`} aria-hidden="true">
                <div className={styles.liquid} />
                {brewing && [0, 1, 2].map((b) => <span key={b} className={styles.bubble} style={{ "--b": b } as CSSProperties} />)}
              </div>
              <h3 className="font-semibold">
                <span className="text-zinc-500">Phase {phase.id} ·</span> {phase.name}
              </h3>
              <p className="mb-3 text-xs text-zinc-500">
                {done}/{items.length} shipped · done when: {phase.goal.toLowerCase()}
              </p>
              <ol className="space-y-2">
                {items.map((f, i) => (
                  <FeatureCard key={f.id} feature={f} index={i} isNew={justShipped.includes(f)} />
                ))}
              </ol>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function FeatureCard({ feature: f, index, isNew }: { feature: Feature; index: number; isNew: boolean }) {
  const progress = featureProgress(f);
  return (
    <li
      className={`${styles.card} ${styles[f.status]} ${isNew ? styles.cardNew : ""} relative rounded-lg border p-3 ${CARD[f.status]}`}
      style={{ "--delay": `${index * 70}ms` } as CSSProperties}
    >
      <span className={styles.stub} aria-hidden="true" />
      <div className="flex items-start justify-between gap-2">
        <h4 className="text-sm font-medium">{f.href && f.status === "shipped" ? <Link href={f.href} className="hover:underline">{f.name}</Link> : f.name}</h4>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[0.65rem] font-semibold ${STATUS_CHIP[f.status]}`}>
          {STATUS_LABEL[f.status]}
        </span>
      </div>
      <p className="mt-1 text-xs leading-5 text-zinc-600 dark:text-zinc-400">{f.summary}</p>
      {f.status === "shipped" && f.shippedOn && <p className="mt-1 text-[0.65rem] text-zinc-500">Shipped {f.shippedOn}</p>}
      {f.status === "brewing" && (
        <div className="mt-2">
          <div className="h-1.5 overflow-hidden rounded-full bg-amber-500/20" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label={`${f.name} progress`}>
            <div className={`${styles.progress} h-full rounded-full bg-amber-500`} style={{ width: `${progress}%` }} />
          </div>
          {f.tasks && (
            <ul className="mt-2 space-y-0.5 text-[0.7rem] text-zinc-600 dark:text-zinc-400">
              {f.tasks.map((t) => (
                <li key={t.label} className={t.done ? "line-through opacity-60" : ""}>{t.done ? "✓" : "○"} {t.label}</li>
              ))}
            </ul>
          )}
          <span className={styles.steam} aria-hidden="true"><i /><i /><i /></span>
        </div>
      )}
    </li>
  );
}

function ProgressRing({ percent }: { percent: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-20 w-20 shrink-0" role="img" aria-label={`${percent}% of planned features shipped`}>
      <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90">
        <circle cx="40" cy="40" r={r} fill="none" strokeWidth="7" className="stroke-zinc-200 dark:stroke-zinc-800" />
        <circle
          cx="40" cy="40" r={r} fill="none" strokeWidth="7" strokeLinecap="round"
          className={`${styles.ring} stroke-emerald-500`}
          style={{ "--c": c, "--target": c * (1 - percent / 100) } as CSSProperties}
          strokeDasharray={c}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-sm font-semibold tabular-nums">{percent}%</span>
    </div>
  );
}

/** Features whose status became "shipped" since this browser last opened the brewery. */
function useJustShipped(features: Feature[]): Feature[] {
  const [fresh, setFresh] = useState<Feature[]>([]);
  useEffect(() => {
    const seen = readSeen();
    // First visit: nothing to announce, just remember the current state.
    if (seen) setFresh(features.filter((f) => f.status === "shipped" && seen[f.id] !== undefined && seen[f.id] !== "shipped"));
    localStorage.setItem(SEEN_KEY, JSON.stringify(Object.fromEntries(features.map((f) => [f.id, f.status]))));
  }, [features]);
  return fresh;
}

function readSeen(): Record<string, FeatureStatus> | null {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "null");
  } catch {
    return null;
  }
}
