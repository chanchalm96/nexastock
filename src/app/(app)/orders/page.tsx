import { t, trMap } from "@/lib/i18n";
import Link from "next/link";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { advanceLeft, listOrders } from "@/server/orders";
import { dateText, tk, toBn, todayDhaka } from "@/lib/format";
import { PageBody, PageHeader, Empty } from "@/components/page";
import { Pager } from "@/components/pager";

const SIZE = 50;
const ORDER_STATUS = trMap({ open: "খোলা", partial: "কিছু দেওয়া হয়েছে", done: "সম্পন্ন", cancelled: "বাতিল" });
const PO_STATUS = trMap({ open: "খোলা", partial: "কিছু এসেছে", done: "সম্পন্ন", cancelled: "বাতিল" });
const FILTERS = [["pending", "চলমান"], ["", "সব"], ["done", "সম্পন্ন"], ["cancelled", "বাতিল"]] as const;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ type?: string; q?: string; status?: string; page?: string }> }) {
  const ctx = await requireCtx("sell");
  const sp = await searchParams;
  const seePO = can(ctx.role, "purchase");
  const kind = sp.type === "purchase" && seePO ? "purchase" : "sale";
  const status = sp.status ?? "pending";
  const page = Math.max(1, Number(sp.page) || 1);
  const list = await listOrders(ctx.shop.id, kind, { q: sp.q, status, limit: SIZE, offset: (page - 1) * SIZE });
  const today = todayDhaka();
  const href = (p: Record<string, string>) => `/orders?${new URLSearchParams({ type: kind, status, ...p }).toString()}`;

  return (
    <>
      <PageHeader
        title={t("অর্ডার")}
        sub={t("আগে কথা পাকা, পরে মাল দেওয়া বা আনা")}
        actions={
          <>
            {seePO && <Link href="/orders/new-purchase" className="btn-secondary">{t("+ পারচেজ অর্ডার")}</Link>}
            <Link href="/orders/new" className="btn-primary">{t("+ সেলস অর্ডার")}</Link>
          </>
        }
      />
      <PageBody className="space-y-4">
        {seePO && (
          <div className="flex gap-1">
            {(["sale", "purchase"] as const).map((k) => (
              <Link key={k} href={`/orders?type=${k}`} className={`rounded-lg px-3 py-1.5 text-sm ${kind === k ? "bg-brand-600 text-ink-900" : "border border-slate-300 bg-(--nx-surface) text-slate-700"}`}>
                {k === "sale" ? t("সেলস অর্ডার") : t("পারচেজ অর্ডার")}
              </Link>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map(([k, label]) => (
            <Link key={k} href={href({ status: k })} className={`rounded-lg px-3 py-1.5 text-sm ${status === k ? "bg-slate-800 text-white" : "border border-slate-200 bg-(--nx-surface) text-slate-600"}`}>
              {t(label)}
            </Link>
          ))}
          <form className="ml-auto">
            <input type="hidden" name="type" value={kind} />
            <input type="hidden" name="status" value={status} />
            <input name="q" defaultValue={sp.q} placeholder={kind === "sale" ? t("অর্ডার নং বা কাস্টমার") : t("অর্ডার নং বা সাপ্লায়ার")} className="input w-56" />
          </form>
        </div>
        {list.rows.length === 0 ? (
          <Empty>{sp.q ? t("কিছু পাওয়া যায়নি") : kind === "sale" ? t("এখনো কোনো সেলস অর্ডার নেই") : t("এখনো কোনো পারচেজ অর্ডার নেই")}</Empty>
        ) : (
          <div className="card overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>{t("অর্ডার")}</th>
                  <th>{t("তারিখ")}</th>
                  <th>{kind === "sale" ? t("কাস্টমার") : t("সাপ্লায়ার")}</th>
                  <th>{kind === "sale" ? t("মাল দেওয়ার তারিখ") : t("মাল আসার তারিখ")}</th>
                  <th className="text-right">{t("মোট")}</th>
                  <th className="text-right">{t("অগ্রিম বাকি")}</th>
                  <th className="text-right">{t("অবস্থা")}</th>
                </tr>
              </thead>
              <tbody>
                {list.rows.map(({ order: o, party }) => {
                  const late = (o.status === "open" || o.status === "partial") && o.dueDate && o.dueDate < today;
                  return (
                    <tr key={o.id} className={o.status === "cancelled" ? "text-slate-400" : "hover:bg-slate-50"}>
                      <td><Link href={`/orders/${o.id}`} className="font-medium text-brand-700">#{toBn(o.orderNo)}</Link></td>
                      <td className="whitespace-nowrap">{dateText(o.date)}</td>
                      <td>{party ?? o.customerName ?? <span className="text-slate-400">—</span>}</td>
                      <td className={`whitespace-nowrap ${late ? "font-medium text-red-600" : ""}`}>{o.dueDate ? dateText(o.dueDate) : "—"}</td>
                      <td className="text-right">{tk(o.total)}</td>
                      <td className="text-right">{advanceLeft(o) ? tk(advanceLeft(o)) : "—"}</td>
                      <td className="text-right">
                        <span className={`badge ${o.status === "done" ? "bg-brand-50 text-brand-700" : o.status === "cancelled" ? "bg-slate-100" : late ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>
                          {late ? t("দেরি হচ্ছে") : (kind === "sale" ? ORDER_STATUS : PO_STATUS)[o.status]}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={page} total={list.count} size={SIZE} params={{ type: kind, q: sp.q, status }} />
      </PageBody>
    </>
  );
}
