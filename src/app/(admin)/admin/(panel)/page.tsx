import { initLang } from "@/lib/i18n-server";
import { t, trArr } from "@/lib/i18n";
import Link from "next/link";
import { AlertTriangle, Banknote, CalendarRange, Clock, Percent, Receipt, Store, UserPlus } from "lucide-react";
import { adminOverview } from "@/server/admin-stats";
import { dateText, tk, toBn, todayDhaka } from "@/lib/format";
import { planById } from "@/lib/plans";
import { change } from "@/server/dashboard";
import { Kpi, Panel } from "@/components/kpi";
import { BarChart } from "@/components/charts";
import { AdminPage, StatusBadge, STATUS, ago } from "./ui";
import { shopStatus } from "@/server/admin-stats";

const MONTHS = trArr(["জানু", "ফেব্রু", "মার্চ", "এপ্রি", "মে", "জুন", "জুলা", "আগ", "সেপ্টে", "অক্টো", "নভে", "ডিসে"]);

export default async function AdminOverview() {
  await initLang();
  const o = await adminOverview();
  const order = ["active", "trial", "grace", "expired", "suspended"] as const;
  const colors = { active: "#02d286", trial: "#0ea5e9", grace: "#f59e0b", expired: "#f43f5e", suspended: "#94a3b8" };

  return (
    <AdminPage title={t("সারাংশ")} sub={t("{0} · সব দোকান মিলিয়ে", dateText(todayDhaka()))}>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label={t("মাসিক আয় (পেইড দোকান)")} value={tk(o.mrr)} icon={Banknote} tone="brand" note={t("{0}টা পেইড দোকান", toBn(o.counts.active))} money={false} />
        <Kpi label={t("এই মাসে পাওয়া টাকা")} value={tk(o.thisMonth.total)} icon={CalendarRange} tone="sky" change={change(o.thisMonth.total, o.lastMonth.total)} note={t("{0}টা পেমেন্ট", toBn(o.thisMonth.count))} href="/admin/payments" money={false} />
        <Kpi label={t("মোট দোকান")} value={toBn(o.total)} icon={Store} tone="violet" note={t("এই সপ্তাহে নতুন {0}টা", toBn(o.newThisWeek))} href="/admin/shops" money={false} />
        <Kpi label={t("ট্রায়াল থেকে পেইড")} value={`${toBn(o.conversion)}%`} icon={Percent} tone="amber" note={t("যারা একবার হলেও টাকা দিয়েছে")} money={false} />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel title={t("দোকানের অবস্থা")} action={<Link href="/admin/shops" className="text-brand-700">{t("সব দোকান")}</Link>}>
          <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
            {order.map((k) => o.counts[k] > 0 && <div key={k} style={{ width: `${(o.counts[k] / Math.max(1, o.total)) * 100}%`, background: colors[k] }} />)}
          </div>
          <ul className="mt-4 space-y-2.5">
            {order.map((k) => (
              <li key={k}>
                <Link href={`/admin/shops?status=${k}`} className="flex items-center justify-between text-sm hover:underline">
                  <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: colors[k] }} />{t(STATUS[k].label)}</span>
                  <span className="font-semibold">{toBn(o.counts[k])}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4 text-sm">
            <div><div className="text-xs text-slate-500">{t("আজ বিক্রি হয়েছে")}</div><div className="font-semibold">{toBn(o.activity.salesToday)}{t("টা")}</div></div>
            <div><div className="text-xs text-slate-500">{t("৭ দিনে চালু দোকান")}</div><div className="font-semibold">{toBn(o.activity.activeShops7)}{t("টা")}</div></div>
          </div>
        </Panel>

        <Panel className="lg:col-span-2" title={<>{t("আয়")} <span className="font-normal text-slate-400">{t("· শেষ ৬ মাস")}</span></>}>
          <BarChart labels={o.months.map((m) => MONTHS[Number(m.month.slice(5, 7)) - 1])} series={[{ label: t("পাওয়া টাকা"), color: "#02d286", values: o.months.map((m) => m.total) }]} height={180} />
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel className="lg:col-span-2" title={<span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-500" />{t("মনোযোগ দরকার")}</span>}>
          {o.attention.length === 0 ? <p className="text-sm text-slate-500">{t("এখন কোনো দোকান নিয়ে চিন্তার কিছু নেই।")}</p> : (
            <ul className="divide-y divide-slate-100">
              {o.attention.map(({ row, reason, tone }) => (
                <li key={row.shop.id}>
                  <Link href={`/admin/shops/${row.shop.id}`} className="flex items-center gap-3 py-2.5 hover:bg-slate-50">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone === "rose" ? "bg-rose-50 text-rose-600" : tone === "amber" ? "bg-amber-50 text-amber-600" : "bg-slate-100 text-slate-500"}`}><Clock className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{row.shop.name}</div>
                      <div className="truncate text-xs text-slate-500">{reason}{row.ownerPhone ? ` · ${toBn(row.ownerPhone)}` : ""}</div>
                    </div>
                    <StatusBadge status={shopStatus(row.shop)} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={<span className="flex items-center gap-2"><UserPlus className="h-4 w-4 text-sky-500" />{t("নতুন দোকান")}</span>} action={<span className="text-xs text-slate-500">{t("৩০ দিন")}</span>}>
          <BarChart labels={o.signups.map((s) => toBn(Number(s.date.slice(8, 10))))} every={7} unit={1} height={140} series={[{ label: t("নতুন দোকান"), color: "#0ea5e9", values: o.signups.map((s) => s.count) }]} />
          <ul className="mt-3 space-y-2 border-t border-slate-100 pt-3">
            {o.recentShops.map((r) => (
              <li key={r.shop.id} className="flex items-center justify-between gap-2 text-sm">
                <Link href={`/admin/shops/${r.shop.id}`} className="truncate hover:underline">{r.shop.name}</Link>
                <span className="shrink-0 text-xs text-slate-500">{ago(r.shop.createdAt)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel title={<span className="flex items-center gap-2"><Receipt className="h-4 w-4 text-brand-600" />{t("সাম্প্রতিক পেমেন্ট")}</span>} action={<Link href="/admin/payments" className="text-brand-700">{t("সব")}</Link>}>
        {o.recentPayments.length === 0 ? <p className="text-sm text-slate-500">{t("এখনো কোনো পেমেন্ট লেখা হয়নি। দোকানের পাতায় গিয়ে পেমেন্ট লেখা যায়।")}</p> : (
          <ul className="divide-y divide-slate-100">
            {o.recentPayments.map(({ p, shopName }) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <Link href={`/admin/shops/${p.shopId}`} className="truncate font-medium hover:underline">{shopName}</Link>
                  <div className="text-xs text-slate-500">{planById(p.plan)?.label ?? p.plan} · {toBn(p.months)} {t("মাস ·")} {ago(p.createdAt)}{p.method ? ` · ${p.method}` : ""}</div>
                </div>
                <span className="shrink-0 font-semibold">{tk(p.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </AdminPage>
  );
}
