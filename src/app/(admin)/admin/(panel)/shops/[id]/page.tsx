import { initLang } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Phone } from "lucide-react";
import { adminShopDetail, shopStatus } from "@/server/admin-stats";
import { businessType } from "@/lib/business-types";
import { planById, subscriptionState } from "@/lib/plans";
import { ROLE_LABELS } from "@/lib/permissions";
import { dateText, tk, toBn, todayDhaka } from "@/lib/format";
import { Panel } from "@/components/kpi";
import { StatusBadge, ago } from "../../ui";
import { RecordForm } from "./record-form";
import { AdminNote, ExtendTrial, SuspendToggle } from "./controls";

export default async function AdminShopPage({ params }: { params: Promise<{ id: string }> }) {
  await initLang();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const d = await adminShopDetail(id);
  if (!d) notFound();
  const st = shopStatus(d.shop);
  const sub = subscriptionState(d.shop);
  const facts: [string, React.ReactNode][] = [
    [t("ধরন"), businessType(d.shop.businessType).label],
    [t("খোলা হয়েছে"), dateText(todayDhaka(d.shop.createdAt))],
    [t("প্যাকেজ"), planById(d.shop.plan)?.label ?? t("ট্রায়াল")],
    [t("মেয়াদ"), sub.endsAt ? t("{0} ({1})", dateText(todayDhaka(sub.endsAt)), sub.daysLeft >= 0 ? t("{0} দিন বাকি", toBn(sub.daysLeft)) : t("শেষ")) : t("নেই")],
    [t("শেষ বিক্রি"), ago(d.lastSale)],
    [t("শেষ লগইন"), ago(d.lastLogin)],
    [t("৩০ দিনে বিক্রি"), t("{0}টা · {1}", toBn(d.money.count30), tk(d.money.sales30))],
    [t("প্রোডাক্ট / ইউজার"), `${toBn(d.products)} / ${toBn(d.users)}`],
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 lg:p-6">
      <Link href="/admin/shops" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" />{t("সব দোকান")}</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-bold tracking-tight sm:text-2xl">{d.shop.name} <StatusBadge status={st} /></h1>
          <p className="text-sm text-slate-500">{d.ownerName ?? t("মালিক নেই")}{d.shop.address ? ` · ${d.shop.address}` : ""}</p>
        </div>
        {d.ownerPhone && (
          <a href={`tel:${d.ownerPhone}`} className="btn-secondary"><Phone className="h-4 w-4" />{toBn(d.ownerPhone)}</a>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Panel title={t("তথ্য")}>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
              {facts.map(([k, v]) => (
                <div key={k}><dt className="text-xs text-slate-500">{k}</dt><dd className="mt-0.5 text-sm font-medium text-slate-900">{v}</dd></div>
              ))}
            </dl>
          </Panel>

          <Panel title={t("ইউজার ({0})", toBn(d.members.length))}>
            <ul className="divide-y divide-slate-100">
              {d.members.map((m) => (
                <li key={m.phone} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <div className="min-w-0"><div className="truncate font-medium">{m.name}</div><div className="text-xs text-slate-500">{toBn(m.phone)}</div></div>
                  <span className={`badge ${m.active ? "bg-slate-100 text-slate-700" : "bg-rose-50 text-rose-600"}`}>{ROLE_LABELS[m.role]}{m.active ? "" : t(" · বন্ধ")}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title={t("পেমেন্টের ইতিহাস ({0})", toBn(d.payments.length))}>
            {d.payments.length === 0 ? <p className="text-sm text-slate-500">{t("এখনো কোনো পেমেন্ট নেই।")}</p> : (
              <ul className="divide-y divide-slate-100">
                {d.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div>
                      <div className="font-medium">{planById(p.plan)?.label ?? p.plan} · {toBn(p.months)} {t("মাস")}</div>
                      <div className="text-xs text-slate-500">{dateText(todayDhaka(p.createdAt))}{p.method ? ` · ${p.method}` : ""}{p.reference ? ` · ${p.reference}` : ""} · {dateText(todayDhaka(p.paidUntil))} {t("পর্যন্ত")}</div>
                    </div>
                    <span className="shrink-0 font-semibold">{tk(p.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel title={t("পেমেন্ট লিখুন")}><RecordForm shopId={d.shop.id} /></Panel>
          <Panel title={t("ট্রায়াল বাড়ানো")}><ExtendTrial shopId={d.shop.id} /></Panel>
          <Panel title={t("নোট (শুধু আপনি দেখবেন)")}><AdminNote shopId={d.shop.id} note={d.shop.adminNote ?? ""} /></Panel>
          <Panel title={t("দোকানের অ্যাকাউন্ট")}><SuspendToggle shopId={d.shop.id} suspended={!!d.shop.suspendedAt} /></Panel>
        </div>
      </div>
    </div>
  );
}
