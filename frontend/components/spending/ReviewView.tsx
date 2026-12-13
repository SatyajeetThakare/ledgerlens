import type { ReviewGroup } from "@/backend/insights/service";
import { formatRupees } from "@/shared/money";
import { card } from "../../ui";
import { CategorizeRunner } from "./CategorizeRunner";
import { TxnActions, type CategoryOption } from "./TxnActions";
import m from "./motion.module.css";

/** Merchants waiting for a decision. One choice per merchant; it is remembered for every payment to them. */
export function ReviewView({ groups, pendingForAi, categories }: { groups: ReviewGroup[]; pendingForAi: number; categories: CategoryOption[] }) {
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Review</h1>
          <p className="text-sm text-zinc-500">Payments no rule recognised, or that the local AI was unsure about. Your choice becomes a rule.</p>
        </div>
        {pendingForAi > 0 && <CategorizeRunner />}
      </header>
      {groups.length === 0 ? (
        <div className={`${card} text-center text-sm text-zinc-500`}>All caught up. Every payment has a category.</div>
      ) : (
        <ul className="space-y-2">
          {groups.map((g, i) => (
            <li key={`${g.merchant}-${g.direction}`} className={`${card} ${m.rise} flex flex-wrap items-center justify-between gap-3`} style={{ animationDelay: `${Math.min(i * 30, 400)}ms` }}>
              <div className="min-w-0 text-sm">
                <p className="truncate font-medium">{g.merchant} <span className="font-normal text-zinc-500">· {g.direction === "out" ? "paid" : "received"} {formatRupees(g.total)} in {g.count} payment{g.count === 1 ? "" : "s"}</span></p>
                <p className="truncate text-xs text-zinc-500" title={g.first.description}>{g.first.date} · {g.first.description}</p>
                {g.guess && <p className="text-xs text-zinc-500">Local AI guessed {g.guess}{g.confidence !== null ? ` (${Math.round(g.confidence * 100)}% sure)` : ""}</p>}
              </div>
              <TxnActions id={g.first.id} merchant={g.merchant} categoryId={g.first.categoryId} excluded={false} categories={categories} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
