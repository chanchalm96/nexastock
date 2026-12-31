import { t } from "@/lib/i18n";
import Link from "next/link";
import { requireCtx } from "@/lib/auth";
import { listPurchaseReturns } from "@/server/purchase-returns";
import { dateText, tk, toBn } from "@/lib/format";
import { PageBody, PageHeader, Empty } from "@/components/page";
import { DateFilter, readRange } from "@/components/date-filter";

export default async function PurchaseReturnsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const ctx = await requireCtx("purchase");
  const { from, to } = readRange(await searchParams);
  const list = await listPurchaseReturns(ctx.shop.id, { from, to, limit: 200 });
  return (
    <>
      <PageHeader title={t("কেনা ফেরত")} sub={t("এই সময়ে মোট {0}", tk(list.total))} back="/purchases" actions={<Link href="/purchases/returns/new" className="btn-primary">{t("+ মাল ফেরত দিন")}</Link>} />
      <PageBody className="space-y-4">
        <DateFilter from={from} to={to} />
        {list.rows.length === 0 ? (
          <Empty>{t("এই সময়ে সাপ্লায়ারকে কোনো মাল ফেরত দেওয়া হয়নি")}</Empty>
        ) : (
          <div className="card overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>{t("নং")}</th><th>{t("তারিখ")}</th><th>{t("সাপ্লায়ার")}</th><th className="text-right">{t("মোট")}</th><th className="text-right">{t("নগদে পেলাম")}</th><th className="text-right">{t("দেনা থেকে কাটা")}</th></tr>
              </thead>
              <tbody>
                {list.rows.map(({ ret: r, party }) => (
                  <tr key={r.id}>
                    <td>#{toBn(r.returnNo)}</td>
                    <td className="whitespace-nowrap">{dateText(r.date)}</td>
                    <td><Link href={`/parties/${r.partyId}`} className="hover:text-brand-700">{party}</Link></td>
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
