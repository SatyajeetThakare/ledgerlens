import { getDb } from "@/backend/db/client";
import { listAccounts } from "@/backend/queries/accounts";
import { listTransactions, TransactionFilters } from "@/backend/queries/transactions";
import { TransactionsView } from "@/frontend/components/TransactionsView";

export const dynamic = "force-dynamic";

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const params = Object.fromEntries(Object.entries(await searchParams).filter(([, v]) => v !== ""));
  const filters = TransactionFilters.catch(TransactionFilters.parse({})).parse(params);
  const db = getDb();
  return <TransactionsView result={listTransactions(db, filters)} accounts={listAccounts(db)} params={params} />;
}
