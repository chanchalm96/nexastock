import { initLang } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { Search, ChevronRight } from "lucide-react";
import { adminShops, shopStatus, type ShopStatus } from "@/server/admin-stats";
import { businessType } from "@/lib/business-types";
import { subscriptionState } from "@/lib/plans";
import { dateText, toBn, todayDhaka } from "@/lib/format";
import { AdminPage, StatusBadge, STATUS, ago } from "../ui";

const FILTERS: (ShopStatus | "all")[] = ["all", "active", "trial", "grace", "expired", "suspended"];

export default async function AdminShops({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  await initLang();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase();
  const status = FILTERS.includes(sp.status as ShopStatus) ? (sp.status as ShopStatus | "all") : "all";
  const all = await adminShops();
  const rows = all.map((r) => ({ ...r, st: shopStatus(r.shop), sub: subscriptionState(r.shop) }));
  const count = (s: ShopStatus | "all") => (s === "all" ? rows.length : rows.filter((r) => r.st === s).length);
  const shown = rows.filter(
    (r) => (status === "all" || r.st === status) && (!q || [r.shop.name, r.ownerName, r.ownerPhone, r.shop.phone].some((v) => v?.toLowerCase().includes(q))),
  );
  const link = (s: string) => `/admin/shops?status=${s}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <AdminPage title={t("দোকান")} sub={t("মোট {0}টা দোকান", toBn(rows.length))}>
      <form className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input name="q" defaultValue={sp.q} placeholder={t("দোকান, মালিক বা ফোন নম্বর দিয়ে খুঁজুন")} className="input pl-9" />
        {status !== "all" && <input type="hidden" name="status" value={status} />}
      </form>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {FILTERS.map((s) => (
          <Link key={s} href={link(s)} className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${status === s ? "bg-ink-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>
            {s === "all" ? t("সব") : t(STATUS[s].label)} <span className="opacity-60">{toBn(count(s))}</span>
          </Link>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">{t("এই খোঁজে কোনো দোকান নেই।")}</div>
      ) : (
        <>
          {/* ফোনে কার্ড */}
          <ul className="space-y-3 md:hidden">
            {shown.map((r) => (
              <li key={r.shop.id}>
                <Link href={`/admin/shops/${r.shop.id}`} className="block rounded-2xl border border-slate-200 bg-white p-4 active:bg-slate-50">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-900">{r.shop.name}</div>
                      <div className="truncate text-sm text-slate-500">{r.ownerName ?? t("মালিক নেই")}{r.ownerPhone ? ` · ${toBn(r.ownerPhone)}` : ""}</div>
                    </div>
                    <StatusBadge status={r.st} />
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-lg bg-slate-50 py-1.5"><div className="font-semibold text-slate-900">{toBn(r.sales)}</div>{t("বিক্রি")}</div>
                    <div className="rounded-lg bg-slate-50 py-1.5"><div className="font-semibold text-slate-900">{toBn(r.products)}</div>{t("প্রোডাক্ট")}</div>
                    <div className="rounded-lg bg-slate-50 py-1.5"><div className="font-semibold text-slate-900">{toBn(r.users)}</div>{t("ইউজার")}</div>
                  </div>
                  <div className="mt-2 flex justify-between text-xs text-slate-500">
                    <span>{businessType(r.shop.businessType).label}</span>
                    <span>{r.sub.endsAt ? t("{0} পর্যন্ত", dateText(todayDhaka(r.sub.endsAt))) : ""}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          {/* কম্পিউটারে টেবিল */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white md:block">
            <table className="table">
              <thead>
                <tr><th>{t("দোকান")}</th><th>{t("মালিক")}</th><th>{t("বিক্রি / প্রোডাক্ট / ইউজার")}</th><th>{t("শেষ বিক্রি")}</th><th>{t("অবস্থা")}</th><th></th></tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.shop.id} className="hover:bg-slate-50">
                    <td>
                      <Link href={`/admin/shops/${r.shop.id}`} className="font-medium text-slate-900 hover:underline">{r.shop.name}</Link>
                      <div className="text-xs text-slate-500">{businessType(r.shop.businessType).label} {t("· খোলা")} {dateText(todayDhaka(r.shop.createdAt))}</div>
                    </td>
                    <td>{r.ownerName ?? t("নেই")}<div className="text-xs text-slate-500">{r.ownerPhone ? toBn(r.ownerPhone) : ""}</div></td>
                    <td>{toBn(r.sales)} / {toBn(r.products)} / {toBn(r.users)}</td>
                    <td className="text-slate-600">{ago(r.lastSale)}</td>
                    <td>
                      <StatusBadge status={r.st} />
                      {r.sub.endsAt && <div className="mt-0.5 text-xs text-slate-500">{dateText(todayDhaka(r.sub.endsAt))} {t("পর্যন্ত")}</div>}
                    </td>
                    <td className="text-right"><Link href={`/admin/shops/${r.shop.id}`} className="inline-flex text-slate-400 hover:text-slate-700"><ChevronRight className="h-5 w-5" /></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </AdminPage>
  );
}
