import type { Txn } from "@/shared/analysis";
import { REVIEW_BELOW } from "../categorize/aiCategorize";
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

export interface ReviewGroup {
  merchant: string;
  direction: "out" | "in";
  count: number;
  total: number;
  /** The local AI's guess, if it made one with low confidence. */
  guess: string | null;
  confidence: number | null;
  first: Txn;
  ids: number[];
}

/** Payments still waiting for a decision: never categorized, or the local AI was unsure. One row per merchant. */
export function getReviewQueue(db: DB): ReviewGroup[] {
  const groups = new Map<string, ReviewGroup>();
  for (const t of loadLedger(db)) {
    const unsure = t.categoryId === null || (t.by === "llm" && (t.confidence ?? 0) < REVIEW_BELOW);
    if (!unsure || t.excluded) continue;
    const direction = t.amount < 0 ? "out" : "in";
    const key = `${t.merchant}|${direction}`;
    const g = groups.get(key) ?? { merchant: t.merchant, direction, count: 0, total: 0, guess: t.categoryId ? t.category : null, confidence: t.confidence, first: t, ids: [] };
    g.count++;
    g.total += Math.abs(t.amount);
    g.ids.push(t.id);
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => b.total - a.total);
}
