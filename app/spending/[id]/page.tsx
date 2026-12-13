import { notFound } from "next/navigation";
import { getDb } from "@/backend/db/client";
import { getCategoryDetail, listCategories } from "@/backend/insights/service";
import { CategoryDetailView } from "@/frontend/components/spending/CategoryDetailView";

export const dynamic = "force-dynamic";

export default async function CategoryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const { id } = await params;
  const { range, from, to } = await searchParams;
  const categoryId = id === "none" ? null : Number(id);
  if (categoryId !== null && !Number.isInteger(categoryId)) notFound();
  const db = getDb();
  const detail = getCategoryDetail(db, categoryId, { range, from, to });
  if (!detail) notFound();
  const categories = listCategories(db).map(({ id, name, kind }) => ({ id, name, kind }));
  return <CategoryDetailView d={detail} categories={categories} slug={id} />;
}
