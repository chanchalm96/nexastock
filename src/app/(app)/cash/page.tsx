import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { balances, recentAdjustments, recentCashCounts } from "@/server/cash";
import { periodSummary } from "@/server/dashboard";
import { dailyShareText } from "@/server/share";
import { methodLabel } from "@/lib/business-types";
import { dateText, timeText, tk, todayDhaka } from "@/lib/format";
import { PageBody, PageHeader, Stat } from "@/components/page";
import { ShareButtons } from "@/components/share-buttons";
import { AdjustForm } from "./adjust-form";
import { CountForm } from "./count-form";

export default async function CashPage() {
  const ctx = await requireCtx("reports");
  const today = todayDhaka();
  const [bal, adj, counts, day] = await Promise.all([balances(ctx.shop.id), recentAdjustments(ctx.shop.id), recentCashCounts(ctx.shop.id, 10), periodSummary(ctx.shop.id, today, today)]);
  const methods = Object.entries(bal).sort(([a], [b]) => (a === "cash" ? -1 : b === "cash" ? 1 : 0));
  const lastToday = counts.find((c) => c.date === today && c.method === "cash");
  const daily = dailyShareText({
    shop: ctx.shop,
    date: today,
    sales: day.sales,
    collected: day.collected,
    expenses: day.expenses,
    profit: day.profit,
    cashIn: day.cashIn,
    cashOut: day.cashOut,
    handCash: bal.cash ?? 0,
    count: lastToday ? { counted: lastToday.counted, diff: lastToday.diff } : null,
  });
  return (
    <>
      <PageHeader title={t("ক্যাশ ও মোবাইল ব্যাংকিং")} actions={<ShareButtons text={daily} label={t("আজকের হিসাব WhatsApp-এ")} />} />
      <PageBody className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {methods.length === 0 && <Stat label={t("হাতে নগদ")} value={tk(0)} />}
            {methods.map(([m, v]) => <Stat key={m} label={m === "cash" ? t("হাতে নগদ") : methodLabel(m)} value={tk(v)} tone={v < 0 ? "bad" : "default"} />)}
          </div>
          <div className="card overflow-x-auto">
            <div className="border-b border-slate-200 p-3 font-semibold">{t("নগদ গোনার খাতা")}</div>
            {counts.length === 0 ? <p className="p-3 text-sm text-slate-500">{t("প্রতিদিন দোকান বন্ধের আগে ড্রয়ারের টাকা গুনে এখানে লিখুন। কম-বেশি হলে সাথে সাথে ধরা পড়বে।")}</p> : (
              <table className="table">
                <thead><tr><th>{t("কখন")}</th><th className="text-right">{t("হিসাবে")}</th><th className="text-right">{t("গুনে")}</th><th className="text-right">{t("পার্থক্য")}</th></tr></thead>
                <tbody>
                  {counts.map((c) => (
                    <tr key={c.id}>
                      <td className="whitespace-nowrap">{dateText(c.date)} · {timeText(c.createdAt)}<div className="text-xs text-slate-500">{[c.user, c.note, c.adjusted ? t("হিসাব ঠিক করা হয়েছে") : ""].filter(Boolean).join(" · ")}</div></td>
                      <td className="text-right">{tk(c.expected)}</td>
                      <td className="text-right">{tk(c.counted)}</td>
                      <td className={`text-right font-medium ${c.diff === 0 ? "text-brand-700" : c.diff > 0 ? "text-amber-700" : "text-red-600"}`}>{c.diff === 0 ? "✓" : `${c.diff > 0 ? "+" : "-"}${tk(Math.abs(c.diff))}`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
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
        <div className="space-y-4 max-lg:order-first">
          <CountForm expected={bal.cash ?? 0} />
          <AdjustForm />
        </div>
      </PageBody>
    </>
  );
}
