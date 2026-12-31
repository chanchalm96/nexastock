import { t } from "@/lib/i18n";
import Link from "next/link";
import { requireCtx } from "@/lib/auth";
import { listPurchases } from "@/server/purchases";
import { dateText, tk, toBn } from "@/lib/format";
import { PageBody, PageHeader, Empty, Stat } from "@/components/page";
import { DateFilter, readRange } from "@/components/date-filter";

export default async function PurchasesPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; q?: string }> }) {
  const ctx = await requireCtx("purchase");
  const sp = await searchParams;
  const { from, to } = readRange(sp);
  const list = await listPurchases(ctx.shop.id, { from, to, q: sp.q, limit: 200 });
  return (
    <>
      <PageHeader title={t("কেনা")} actions={<><a href={`/purchases/export?from=${from}&to=${to}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`} className="btn-secondary">Excel</a><Link href="/purchases/returns" className="btn-secondary">{t("কেনা ফেরত")}</Link><Link href="/purchases/new" className="btn-primary">{t("+ নতুন কেনা")}</Link></>} />
      <PageBody className="space-y-4">
        <DateFilter from={from} to={to}>
          <input name="q" defaultValue={sp.q} placeholder={t("সাপ্লায়ার")} className="input w-40" />
        </DateFilter>
        <div className="grid grid-cols-3 gap-3">
          <Stat label={t("কেনা")} value={t("{0}টা", toBn(list.count))} />
          <Stat label={t("মোট")} value={tk(list.total)} />
          <Stat label={t("দেনা হয়েছে")} value={tk(list.due)} tone={list.due ? "bad" : "default"} />
        </div>
        {list.rows.length === 0 ? (
          <Empty>{t("এই সময়ে কোনো কেনা নেই")}</Empty>
        ) : (
          <div className="card overflow-x-auto">
            <table className="table">
              <thead><tr><th>{t("নং")}</th><th>{t("তারিখ")}</th><th>{t("সাপ্লায়ার")}</th><th className="text-right">{t("মোট")}</th><th className="text-right">{t("দেনা")}</th></tr></thead>
              <tbody>
                {list.rows.map(({ pur: p, party }) => (
                  <tr key={p.id} className={p.voidedAt ? "text-slate-400 line-through" : "hover:bg-slate-50"}>
                    <td><Link href={`/purchases/${p.id}`} className="font-medium text-brand-700">#{toBn(p.billNo)}</Link>{p.supplierBillNo && <div className="text-xs text-slate-500">{t("মেমো")} {p.supplierBillNo}</div>}</td>
                    <td className="whitespace-nowrap">{dateText(p.date)}</td>
                    <td>{party}</td>
                    <td className="text-right">{tk(p.total)}</td>
                    <td className="text-right">{p.voidedAt ? <span className="badge bg-slate-100 no-underline">{t("বাতিল")}</span> : p.due > 0 ? <span className="text-red-600">{tk(p.due)}</span> : <span className="text-slate-400">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PageBody>
    </>
  );
}
