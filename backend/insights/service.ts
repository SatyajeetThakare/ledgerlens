import { buildInsights } from "../analysis/patterns";
import { loadLedger } from "../analysis/ledger";
import { categoryDetail, summarize } from "../analysis/spending";
import type { DB } from "../db/client";
import { categories } from "../db/schema";
import { categoryFacts, overviewFacts, prepareFacts } from "./facts";
import { getNote, type Note } from "./notes";

export type RangeQuery = { range?: string; from?: string; to?: string };
const today = () => new Date().toISOString().slice(0, 10);

export const getSummary = (db: DB, q: RangeQuery) => summarize(loadLedger(db), q);
export const getInsights = (db: DB) => buildInsights(loadLedger(db), today());
export const getCategoryDetail = (db: DB, id: number | null, q: RangeQuery) => categoryDetail(loadLedger(db), id, q);
export const listCategories = (db: DB) => db.select().from(categories).all().sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));

/** A local-AI note for a screen. Facts are computed first; the AI only words them. */
export async function getScreenNote(db: DB, topic: "overview" | "category" | "prepare", q: RangeQuery & { id?: number | null }): Promise<Note | null> {
  const txns = loadLedger(db);
  if (topic === "category") {
    const d = categoryDetail(txns, q.id ?? null, q);
    return d ? getNote(db, `category: ${d.name}`, categoryFacts(d)) : null;
  }
  const ins = buildInsights(txns, today());
  if (topic === "prepare") return getNote(db, "money to prepare in the next 12 months", prepareFacts(ins));
  const s = summarize(txns, q);
  return s ? getNote(db, "spending overview", overviewFacts(s, ins)) : null;
}
