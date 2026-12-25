import { getDb } from "@/backend/db/client";
import { listCategories } from "@/backend/insights/service";
import { listAccounts } from "@/backend/queries/accounts";
import { listTransactions, paymentCards, paymentsByPayee, TransactionFilters } from "@/backend/queries/transactions";
import { TransactionsView } from "@/frontend/components/TransactionsView";

export const dynamic = "force-dynamic";

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const params = Object.fromEntries(Object.entries(await searchParams).filter(([, v]) => v !== ""));
  const filters = TransactionFilters.catch(TransactionFilters.parse({})).parse(params);
  const db = getDb();
  const view = params.view === "date" || params.view === "payee" ? params.view : "category";
  return (
    <TransactionsView
      grouped={view === "category" ? paymentCards(db, filters) : null}
      list={view === "date" ? listTransactions(db, filters) : null}
      payees={view === "payee" ? paymentsByPayee(db, filters) : null}
      categories={listCategories(db).map(({ id, name, kind }) => ({ id, name, kind }))}
      accounts={listAccounts(db)}
      params={params}
    />
  );
}
