import { getDb } from "@/backend/db/client";
import { listCategories } from "@/backend/insights/service";
import { listAccounts } from "@/backend/queries/accounts";
import { listTransactions, paymentsByCategory, TransactionFilters } from "@/backend/queries/transactions";
import { TransactionsView } from "@/frontend/components/TransactionsView";

export const dynamic = "force-dynamic";

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const params = Object.fromEntries(Object.entries(await searchParams).filter(([, v]) => v !== ""));
  const filters = TransactionFilters.catch(TransactionFilters.parse({})).parse(params);
  const db = getDb();
  const byDate = params.view === "date";
  return (
    <TransactionsView
      grouped={byDate ? null : paymentsByCategory(db, filters)}
      list={byDate ? listTransactions(db, filters) : null}
      categories={listCategories(db).map(({ id, name, kind }) => ({ id, name, kind }))}
      accounts={listAccounts(db)}
      params={params}
    />
  );
}
