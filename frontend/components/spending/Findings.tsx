import Link from "next/link";
import type { Finding } from "@/shared/analysis";
import m from "./motion.module.css";

const SEVERITY: Record<Finding["severity"], { icon: string; label: string; cls: string }> = {
  act: { icon: "!", label: "Act", cls: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300" },
  watch: { icon: "▲", label: "Watch", cls: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300" },
  info: { icon: "i", label: "Note", cls: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300" },
};

/** Findings as short cards. Each carries an icon and a word for its severity, and links to where to look. */
export function Findings({ items, empty, limit }: { items: Finding[]; empty: string; limit?: number }) {
  const shown = limit ? items.slice(0, limit) : items;
  if (shown.length === 0) return <p className="text-sm text-zinc-500">{empty}</p>;
  return (
    <ul className="space-y-2">
      {shown.map((f, i) => {
        const s = SEVERITY[f.severity];
        const href = f.categoryId !== undefined ? `/spending/${f.categoryId ?? "none"}?range=all` : null;
        return (
          <li key={f.id} className={`${m.rise} rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900`} style={{ animationDelay: `${i * 50}ms` }}>
            <div className="flex items-start gap-2">
              <span className={`mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${s.cls}`}>
                <span aria-hidden>{s.icon}</span>{s.label}
              </span>
              <div className="min-w-0 text-sm">
                <p className="font-medium">{href ? <Link href={href} className="hover:underline">{f.title}</Link> : f.title}</p>
                <p className="mt-0.5 text-zinc-600 dark:text-zinc-400">{f.detail}</p>
              </div>
            </div>
          </li>
        );
      })}
      {limit && items.length > limit && <li className="text-xs text-zinc-500">and {items.length - limit} more on the Insights page</li>}
    </ul>
  );
}
