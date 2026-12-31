import { t } from "@/lib/i18n";
import Link from "next/link";
import { requireCtx } from "@/lib/auth";
import { listReturns } from "@/server/returns";
import { dateText, tk, toBn } from "@/lib/format";
import { PageBody, PageHeader, Empty } from "@/components/page";
import { DateFilter, readRange } from "@/components/date-filter";

export default async function ReturnsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const ctx = await requireCtx("sell");
  const { from, to } = readRange(await searchParams);
  const rows = await listReturns(ctx.shop.id, { from, to });
  return (
    <>
      <PageHeader title={t("বিক্রি ফেরত")} actions={<Link href="/returns/new" className="btn-primary">{t("+ মাল ফেরত")}</Link>} />
      <PageBody className="space-y-4">
        <DateFilter from={from} to={to} />
        {rows.length === 0 ? (
          <Empty>{t("এই সময়ে কোনো ফেরত নেই")}</Empty>
        ) : (
          <div className="card overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>{t("নং")}</th><th>{t("তারিখ")}</th><th>{t("কাস্টমার")}</th><th>{t("ইনভয়েস")}</th><th className="text-right">{t("মোট")}</th><th className="text-right">{t("নগদ ফেরত")}</th><th className="text-right">{t("বাকি থেকে কাটা")}</th></tr>
              </thead>
              <tbody>
                {rows.map(({ ret: r, party, invoiceNo }) => (
                  <tr key={r.id}>
                    <td>#{toBn(r.returnNo)}</td>
                    <td className="whitespace-nowrap">{dateText(r.date)}</td>
                    <td>{party ?? <span className="text-slate-400">{t("নগদ")}</span>}</td>
                    <td>{invoiceNo ? <Link className="text-brand-700" href={`/sales/${r.saleId}`}>#{toBn(invoiceNo)}</Link> : "—"}</td>
                    <td className="text-right font-medium">{tk(r.total)}</td>
                    <td className="text-right">{tk(r.refund)}</td>
                    <td className="text-right">{tk(r.dueAdjusted)}</td>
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
