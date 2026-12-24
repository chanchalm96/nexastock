import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { VoidButton } from "@/components/void-button";
import { voidExpenseAction } from "./actions";
import { getExpenseCategories, listExpenses } from "@/server/expenses";
import { methodLabel } from "@/lib/business-types";
import { dateText, tk } from "@/lib/format";
import { PageBody, PageHeader, Empty } from "@/components/page";
import { DateFilter, readRange } from "@/components/date-filter";
import { ExpenseForm } from "./expense-form";

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const ctx = await requireCtx("expense");
  const { from, to } = readRange(await searchParams);
  const canVoid = can(ctx.role, "deleteRecords");
  const [cats, list] = await Promise.all([getExpenseCategories(ctx.shop.id), listExpenses(ctx.shop.id, { from, to })]);
  return (
    <>
      <PageHeader title={t("খরচ")} sub={t("এই সময়ে মোট {0}", tk(list.total))} actions={<a href={`/expenses/export?from=${from}&to=${to}`} className="btn-secondary">Excel</a>} />
      <PageBody className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <DateFilter from={from} to={to} />
          {list.byCategory.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {list.byCategory.map((c) => (
                <span key={c.category ?? "-"} className="rounded-full bg-white px-3 py-1 text-sm ring-1 ring-slate-200">{c.category ? t(c.category) : t("খাত নেই")}: <b>{tk(c.total)}</b></span>
              ))}
            </div>
          )}
          {list.rows.length === 0 ? (
            <Empty>{t("এই সময়ে কোনো খরচ নেই")}</Empty>
          ) : (
            <div className="card overflow-x-auto">
              <table className="table">
                <thead><tr><th>{t("তারিখ")}</th><th>{t("খাত")}</th><th>{t("বিবরণ")}</th><th>{t("মাধ্যম")}</th><th className="text-right">{t("টাকা")}</th>{canVoid && <th />}</tr></thead>
                <tbody>
                  {list.rows.map(({ e, category }) => (
                    <tr key={e.id} className={e.voidedAt ? "text-slate-400 line-through" : ""}>
                      <td className="whitespace-nowrap">{dateText(e.date)}</td>
                      <td>{category ? t(category) : "—"}</td>
                      <td className="text-slate-600">{e.note}</td>
                      <td>{methodLabel(e.method)}</td>
                      <td className="text-right font-medium">{tk(e.amount)}</td>
                      {canVoid && (
                        <td className="text-right no-underline">
                          {e.voidedAt ? (
                            <span className="badge bg-slate-100">{t("বাতিল")}</span>
                          ) : (
                            <VoidButton small action={voidExpenseAction.bind(null, e.id)} label={t("বাতিল")} confirmText={t("খরচটা বাতিল করবেন? টাকাটা আবার হাতে নগদ/যে মাধ্যমে দেওয়া হয়েছিল সেখানে ফেরত যোগ হবে।")} />
                          )}
                        </td>
                      )}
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
