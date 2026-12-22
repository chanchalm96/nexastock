import { requireCtx } from "@/lib/auth";
import { dayBook, cashKindLabel } from "@/server/reports";
import { methodLabel } from "@/lib/business-types";
import { addDays, dateText, timeText, tk, toBn, todayDhaka } from "@/lib/format";
import { PageBody, PageHeader, Stat } from "@/components/page";
import Link from "next/link";
import { PrintButton } from "@/components/print-button";

export default async function DayBookPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const ctx = await requireCtx("reports");
  const sp = await searchParams;
  const today = todayDhaka();
  const date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : today;
  const d = await dayBook(ctx.shop.id, date);
  const cash = d.perMethod.find((m) => m.method === "cash") ?? { opening: 0, in: 0, out: 0, closing: 0 };
  return (
    <>
      <PageHeader title="দিনের হিসাব" sub={dateText(date)} actions={<PrintButton />} />
      <PageBody className="space-y-4">
        <form className="no-print flex flex-wrap items-center gap-2">
          <Link href={`/daybook?date=${addDays(date, -1)}`} className="btn-secondary">← আগের দিন</Link>
          <input type="date" name="date" defaultValue={date} max={today} className="input w-auto" />
          <button className="btn-secondary">দেখান</button>
          {date < today && <Link href={`/daybook?date=${addDays(date, 1)}`} className="btn-secondary">পরের দিন →</Link>}
        </form>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="দিনের শুরুতে নগদ" value={tk(cash.opening)} />
          <Stat label="নগদ এসেছে" value={tk(cash.in)} tone="good" />
          <Stat label="নগদ গেছে" value={tk(cash.out)} tone="bad" />
          <Stat label="দিনের শেষে নগদ" value={tk(cash.closing)} />
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label={`বিক্রি (${toBn(d.sales.count)}টা)`} value={tk(d.sales.total)} />
          <Stat label="বাকিতে বিক্রি" value={tk(d.sales.due)} tone={d.sales.due ? "warn" : "default"} />
          <Stat label="বিক্রি ফেরত" value={tk(d.sales.returns)} />
          <Stat label={`কেনা (${toBn(d.purchases.count)}টা)`} value={tk(d.purchases.total)} />
        </div>
        {d.perMethod.length > 1 && (
          <div className="card overflow-x-auto">
            <table className="table">
              <thead><tr><th>মাধ্যম</th><th className="text-right">শুরু</th><th className="text-right">এসেছে</th><th className="text-right">গেছে</th><th className="text-right">শেষ</th></tr></thead>
              <tbody>
                {d.perMethod.map((m) => (
                  <tr key={m.method}><td>{methodLabel(m.method)}</td><td className="text-right">{tk(m.opening)}</td><td className="text-right text-brand-700">{tk(m.in)}</td><td className="text-right text-red-600">{tk(m.out)}</td><td className="text-right font-semibold">{tk(m.closing)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="card overflow-x-auto">
          <div className="border-b border-slate-200 p-3 font-semibold">সারাদিনের টাকার লেনদেন</div>
          {d.entries.length === 0 ? <p className="p-3 text-sm text-slate-500">এই দিনে কোনো লেনদেন নেই।</p> : (
            <table className="table">
              <thead><tr><th>সময়</th><th>ধরন</th><th>বিবরণ</th><th>মাধ্যম</th><th className="text-right">এসেছে</th><th className="text-right">গেছে</th></tr></thead>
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
