import { requireCtx } from "@/lib/auth";
import { getExpenseCategories, listExpenses } from "@/server/expenses";
import { methodLabel } from "@/lib/business-types";
import { dateText, tk } from "@/lib/format";
import { PageBody, PageHeader, Empty } from "@/components/page";
import { DateFilter, readRange } from "@/components/date-filter";
import { ExpenseForm } from "./expense-form";

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const ctx = await requireCtx("expense");
  const { from, to } = readRange(await searchParams);
  const [cats, list] = await Promise.all([getExpenseCategories(ctx.shop.id), listExpenses(ctx.shop.id, { from, to })]);
  return (
    <>
      <PageHeader title="খরচ" sub={`এই সময়ে মোট ${tk(list.total)}`} />
      <PageBody className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <DateFilter from={from} to={to} />
          {list.byCategory.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {list.byCategory.map((c) => (
                <span key={c.category ?? "-"} className="rounded-full bg-white px-3 py-1 text-sm ring-1 ring-slate-200">{c.category ?? "খাত নেই"}: <b>{tk(c.total)}</b></span>
              ))}
            </div>
          )}
          {list.rows.length === 0 ? (
            <Empty>এই সময়ে কোনো খরচ নেই</Empty>
          ) : (
            <div className="card overflow-x-auto">
              <table className="table">
                <thead><tr><th>তারিখ</th><th>খাত</th><th>বিবরণ</th><th>মাধ্যম</th><th className="text-right">টাকা</th></tr></thead>
                <tbody>
                  {list.rows.map(({ e, category }) => (
                    <tr key={e.id}>
                      <td className="whitespace-nowrap">{dateText(e.date)}</td>
                      <td>{category ?? "—"}</td>
                      <td className="text-slate-600">{e.note}</td>
                      <td>{methodLabel(e.method)}</td>
                      <td className="text-right font-medium">{tk(e.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div><ExpenseForm categories={cats.map((c) => ({ id: c.id, name: c.name }))} /></div>
      </PageBody>
    </>
  );
}
