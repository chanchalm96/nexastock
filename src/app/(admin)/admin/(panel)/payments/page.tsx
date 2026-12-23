import { initLang } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { planById } from "@/lib/plans";
import { dateText, tk, toBn, todayDhaka } from "@/lib/format";
import { AdminPage } from "../ui";

export default async function AdminPayments() {
  await initLang();
  const rows = await db
    .select({ p: schema.subscriptionPayments, shopName: schema.shops.name })
    .from(schema.subscriptionPayments)
    .innerJoin(schema.shops, eq(schema.shops.id, schema.subscriptionPayments.shopId))
    .orderBy(desc(schema.subscriptionPayments.createdAt))
    .limit(500);
  const total = rows.reduce((a, r) => a + r.p.amount, 0);
  return (
    <AdminPage title={t("পেমেন্ট")} sub={t("{0}টা পেমেন্ট · মোট {1}", toBn(rows.length), tk(total))}>
      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">{t("এখনো কোনো পেমেন্ট নেই। দোকানের পাতা থেকে পেমেন্ট লেখা যায়।")}</div>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {rows.map(({ p, shopName }) => (
            <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <div className="min-w-0">
                <Link href={`/admin/shops/${p.shopId}`} className="truncate font-medium hover:underline">{shopName}</Link>
                <div className="text-xs text-slate-500">{dateText(todayDhaka(p.createdAt))} · {planById(p.plan)?.label ?? p.plan} · {toBn(p.months)} {t("মাস")}{p.method ? ` · ${p.method}` : ""}{p.reference ? ` · ${p.reference}` : ""}</div>
              </div>
              <span className="shrink-0 font-semibold">{tk(p.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </AdminPage>
  );
}
