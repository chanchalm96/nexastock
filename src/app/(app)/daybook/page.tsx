import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { dayBook, cashKindLabel } from "@/server/reports";
import { methodLabel } from "@/lib/business-types";
import { addDays, dateText, timeText, tk, toBn, todayDhaka } from "@/lib/format";
import { PageBody, PageHeader, Stat } from "@/components/page";
import Link from "next/link";
import { PrintButton } from "@/components/print-button";
import { DateInput } from "@/components/date-input";

export default async function DayBookPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const ctx = await requireCtx("reports");
  const sp = await searchParams;
  const today = todayDhaka();
  const date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : today;
  const d = await dayBook(ctx.shop.id, date);
  const cash = d.perMethod.find((m) => m.method === "cash") ?? { opening: 0, in: 0, out: 0, closing: 0 };
  return (
    <>
      <PageHeader title={t("দিনের হিসাব")} sub={dateText(date)} actions={<PrintButton />} />
      <PageBody className="space-y-4">
        <form className="no-print flex flex-wrap items-center gap-2">
          <Link href={`/daybook?date=${addDays(date, -1)}`} className="btn-secondary">{t("← আগের দিন")}</Link>
          <DateInput key={date} name="date" defaultValue={date} max={today} className="w-auto" />
          <button className="btn-secondary">{t("দেখান")}</button>
          {date < today && <Link href={`/daybook?date=${addDays(date, 1)}`} className="btn-secondary">{t("পরের দিন →")}</Link>}
        </form>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label={t("দিনের শুরুতে নগদ")} value={tk(cash.opening)} />
          <Stat label={t("নগদ এসেছে")} value={tk(cash.in)} tone="good" />
          <Stat label={t("নগদ গেছে")} value={tk(cash.out)} tone="bad" />
          <Stat label={t("দিনের শেষে নগদ")} value={tk(cash.closing)} />
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label={t("বিক্রি ({0}টা)", toBn(d.sales.count))} value={tk(d.sales.total)} />
          <Stat label={t("বাকিতে বিক্রি")} value={tk(d.sales.due)} tone={d.sales.due ? "warn" : "default"} />
          <Stat label={t("বিক্রি ফেরত")} value={tk(d.sales.returns)} />
          <Stat label={t("কেনা ({0}টা)", toBn(d.purchases.count))} value={tk(d.purchases.total)} />
        </div>
        {d.perMethod.length > 1 && (
          <div className="card overflow-x-auto">
            <table className="table">
              <thead><tr><th>{t("মাধ্যম")}</th><th className="text-right">{t("শুরু")}</th><th className="text-right">{t("এসেছে")}</th><th className="text-right">{t("গেছে")}</th><th className="text-right">{t("শেষ")}</th></tr></thead>
              <tbody>
                {d.perMethod.map((m) => (
                  <tr key={m.method}><td>{methodLabel(m.method)}</td><td className="text-right">{tk(m.opening)}</td><td className="text-right text-brand-700">{tk(m.in)}</td><td className="text-right text-red-600">{tk(m.out)}</td><td className="text-right font-semibold">{tk(m.closing)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="card overflow-x-auto">
          <div className="border-b border-slate-200 p-3 font-semibold">{t("সারাদিনের টাকার লেনদেন")}</div>
          {d.entries.length === 0 ? <p className="p-3 text-sm text-slate-500">{t("এই দিনে কোনো লেনদেন নেই।")}</p> : (
            <table className="table">
              <thead><tr><th>{t("সময়")}</th><th>{t("ধরন")}</th><th>{t("বিবরণ")}</th><th>{t("মাধ্যম")}</th><th className="text-right">{t("এসেছে")}</th><th className="text-right">{t("গেছে")}</th></tr></thead>
              <tbody>
                {d.entries.map((e) => (
                  <tr key={e.id}>
                    <td className="whitespace-nowrap">{timeText(e.createdAt)}</td>
                    <td>{cashKindLabel(e.kind)} {e.ref && <span className="text-slate-500">{toBn(e.ref)}</span>}</td>
                    <td className="text-slate-600">{[e.party, e.note].filter(Boolean).join(" · ")}</td>
                    <td>{methodLabel(e.method)}</td>
                    <td className="text-right text-brand-700">{e.direction === "in" ? tk(e.amount) : ""}</td>
                    <td className="text-right text-red-600">{e.direction === "out" ? tk(e.amount) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </PageBody>
    </>
  );
}
