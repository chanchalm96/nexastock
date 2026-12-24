import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { balances, recentAdjustments } from "@/server/cash";
import { methodLabel } from "@/lib/business-types";
import { dateText, tk } from "@/lib/format";
import { PageBody, PageHeader, Stat } from "@/components/page";
import { AdjustForm } from "./adjust-form";

export default async function CashPage() {
  const ctx = await requireCtx("reports");
  const [bal, adj] = await Promise.all([balances(ctx.shop.id), recentAdjustments(ctx.shop.id)]);
  const methods = Object.entries(bal).sort(([a], [b]) => (a === "cash" ? -1 : b === "cash" ? 1 : 0));
  return (
    <>
      <PageHeader title={t("ক্যাশ ও মোবাইল ব্যাংকিং")} />
      <PageBody className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {methods.length === 0 && <Stat label={t("হাতে নগদ")} value={tk(0)} />}
            {methods.map(([m, v]) => <Stat key={m} label={m === "cash" ? t("হাতে নগদ") : methodLabel(m)} value={tk(v)} tone={v < 0 ? "bad" : "default"} />)}
          </div>
          <div className="card overflow-x-auto">
            <div className="border-b border-slate-200 p-3 font-semibold">{t("শেষ সমন্বয়গুলো")}</div>
            {adj.length === 0 ? <p className="p-3 text-sm text-slate-500">{t("এখনো কিছু নেই।")}</p> : (
              <table className="table">
                <tbody>
                  {adj.map((a) => (
                    <tr key={a.id}>
                      <td className="whitespace-nowrap">{dateText(a.date)}</td>
                      <td>{methodLabel(a.method)}</td>
                      <td className="text-slate-600">{a.note}</td>
                      <td className={`text-right font-medium ${a.direction === "in" ? "text-brand-700" : "text-red-600"}`}>{a.direction === "in" ? "+" : "-"}{tk(a.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
        <div><AdjustForm /></div>
      </PageBody>
    </>
  );
}
