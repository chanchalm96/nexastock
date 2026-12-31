import { t, trMap } from "@/lib/i18n";
import Link from "next/link";
import { requireCtx } from "@/lib/auth";
import { listQuotations } from "@/server/quotations";
import { dateText, tk, toBn, todayDhaka } from "@/lib/format";
import { PageBody, PageHeader, Empty } from "@/components/page";
import { Pager } from "@/components/pager";

const SIZE = 50;
const STATUS = trMap({ open: "খোলা", converted: "বিক্রি হয়েছে", cancelled: "বাতিল" });
const TABS = [["", "সব"], ["open", "খোলা"], ["converted", "বিক্রি হয়েছে"], ["cancelled", "বাতিল"]] as const;

export default async function QuotationsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const ctx = await requireCtx("sell");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const list = await listQuotations(ctx.shop.id, { q: sp.q, status: sp.status, limit: SIZE, offset: (page - 1) * SIZE });
  const today = todayDhaka();

  return (
    <>
      <PageHeader title={t("কোটেশন")} sub={t("দাম জানিয়ে রাখুন, কাস্টমার রাজি হলে এক চাপে বিক্রি")} actions={<Link href="/quotations/new" className="btn-primary">{t("+ নতুন কোটেশন")}</Link>} />
      <PageBody className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {TABS.map(([k, label]) => (
            <Link
              key={k}
              href={k ? `/quotations?status=${k}` : "/quotations"}
              className={`rounded-lg px-3 py-1.5 text-sm ${(sp.status ?? "") === k ? "bg-brand-600 text-ink-900" : "border border-slate-200 bg-white text-slate-600"}`}
            >
              {t(label)}
            </Link>
          ))}
          <form className="ml-auto">
            {sp.status && <input type="hidden" name="status" value={sp.status} />}
            <input name="q" defaultValue={sp.q} placeholder={t("কোটেশন নং বা কাস্টমার")} className="input w-56" />
          </form>
        </div>
        {list.rows.length === 0 ? (
          <Empty>{sp.q || sp.status ? t("কিছু পাওয়া যায়নি") : t("এখনো কোনো কোটেশন নেই")}</Empty>
        ) : (
          <div className="card overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>{t("কোটেশন")}</th>
                  <th>{t("তারিখ")}</th>
                  <th>{t("কাস্টমার")}</th>
                  <th className="text-right">{t("মোট")}</th>
                  <th className="text-right">{t("অবস্থা")}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {list.rows.map(({ quotation: q, party }) => {
                  const expired = q.status === "open" && q.validUntil && q.validUntil < today;
                  return (
                    <tr key={q.id} className={q.status === "cancelled" ? "text-slate-400" : "hover:bg-slate-50"}>
                      <td><Link href={`/quotations/${q.id}`} className="font-medium text-brand-700">#{toBn(q.quoteNo)}</Link></td>
                      <td className="whitespace-nowrap">{dateText(q.date)}</td>
                      <td>{party ?? q.customerName ?? <span className="text-slate-400">—</span>}</td>
                      <td className="text-right">{tk(q.total)}</td>
                      <td className="text-right">
                        <span className={`badge ${q.status === "converted" ? "bg-brand-50 text-brand-700" : q.status === "cancelled" ? "bg-slate-100" : expired ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>
                          {expired ? t("মেয়াদ শেষ") : STATUS[q.status]}
                        </span>
                      </td>
                      <td className="text-right"><a href={`/quotations/${q.id}/print`} target="_blank" className="text-slate-500 hover:text-slate-900" title={t("প্রিন্ট")}>🖨</a></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={page} total={list.count} size={SIZE} params={{ q: sp.q, status: sp.status }} />
      </PageBody>
    </>
  );
}
