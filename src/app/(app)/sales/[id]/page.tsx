import { t } from "@/lib/i18n";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCtx } from "@/lib/auth";
import { can, canSeeCost } from "@/lib/permissions";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { canEditSale, getSale } from "@/server/sales";
import { isUuid } from "@/server/ledger";
import { methodLabel } from "@/lib/business-types";
import { dateText, qtyText, timeText, tk, toBn } from "@/lib/format";
import { PageBody, PageHeader } from "@/components/page";
import { VoidButton } from "./void-button";

export default async function SalePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCtx("sell");
  if (!isUuid(id)) notFound();
  const s = await getSale(ctx.shop.id, id);
  if (!s) notFound();
  const sale = s.sale;
  const showCost = canSeeCost(ctx.role, ctx.shop.settings);
  // বিলের লাভ: নতুন বিক্রির পাতা আর রিপোর্টের একই নিয়ম (সর্বমোট - ডেলিভারি - সেভ হওয়া কেনা দাম); মাল ফেরত হলে ফেরতের টাকা আর কেনা দাম বাদ
  const profit = sale.total - sale.deliveryFee - sale.costTotal;
  const [ret] = showCost && sale.returnedTotal > 0
    ? await db
        .select({ total: sql<number>`coalesce(sum(${schema.saleReturns.total}), 0)::float8`, cost: sql<number>`coalesce(sum(${schema.saleReturns.costTotal}), 0)::float8` })
        .from(schema.saleReturns)
        .where(and(eq(schema.saleReturns.shopId, ctx.shop.id), eq(schema.saleReturns.saleId, sale.id)))
    : [];
  const canReturn = !sale.voidedAt && s.items.some((i) => i.qty > i.returnedQty);

  return (
    <>
      <PageHeader
        title={t("বিক্রি #{0}", toBn(sale.invoiceNo))}
        sub={`${dateText(sale.date)} · ${timeText(sale.createdAt)}${s.seller ? ` · ${s.seller}` : ""}`}
        back="/sales"
        actions={
          <>
            <a href={`/sales/${sale.id}/print`} target="_blank" className="btn-secondary">{t("🖨 প্রিন্ট")}</a>
            {canReturn && <Link href={`/returns/new?sale=${sale.id}`} className="btn-secondary">{t("মাল ফেরত")}</Link>}
            {canEditSale(sale) && can(ctx.role, "deleteRecords") && <Link href={`/sales/${sale.id}/edit`} className="btn-secondary">{t("এডিট")}</Link>}
            {!sale.voidedAt && can(ctx.role, "deleteRecords") && sale.returnedTotal === 0 && <VoidButton id={sale.id} />}
          </>
        }
      />
      <PageBody className="max-w-3xl space-y-4">
        {sale.voidedAt && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{t("এই বিক্রি বাতিল করা হয়েছে। স্টক, টাকা আর বাকি ফেরত গেছে।")}</p>}
        <div className="card p-4">
          <div className="text-sm text-slate-500">{t("কাস্টমার")}</div>
          {s.party ? (
            <Link href={`/parties/${s.party.id}`} className="font-medium text-brand-700">{s.party.name}</Link>
          ) : (
            <div className="font-medium">{sale.customerName || t("নগদ বিক্রি")}</div>
          )}
        </div>
        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>{t("প্রোডাক্ট")}</th>
                <th className="text-right">{t("পরিমাণ")}</th>
                <th className="text-right">{t("দাম")}</th>
                <th className="text-right">{t("মোট")}</th>
                {showCost && <th className="text-right">{t("লাভ")}</th>}
              </tr>
            </thead>
            <tbody>
              {s.items.map((i) => (
                <tr key={i.id}>
                  <td>
                    {i.productId ? <Link href={`/products/${i.productId}`} className="hover:text-brand-700">{i.name}</Link> : i.name}
                    {i.returnedQty > 0 && <div className="text-xs text-amber-700">{t("ফেরত")} {qtyText(i.returnedQty)}</div>}
                  </td>
                  <td className="text-right">{qtyText(i.qty)} {t(i.unit ?? "")}</td>
                  <td className="text-right">{tk(i.price)}{i.discount > 0 && <div className="text-xs text-slate-500">{t("ছাড়")} {tk(i.discount)}</div>}</td>
                  <td className="text-right font-medium">{tk(i.total)}</td>
                  {showCost && <td className="text-right text-slate-500">{tk(i.total - Math.round(i.qty * i.unitCost))}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card ml-auto max-w-sm space-y-1 p-4 text-sm">
          <Row l={t("মোট")}>{tk(sale.subtotal)}</Row>
          {sale.discount > 0 && <Row l={t("ছাড়")}>-{tk(sale.discount)}</Row>}
          {sale.deliveryFee > 0 && <Row l={t("ডেলিভারি")}>{tk(sale.deliveryFee)}</Row>}
          <div className="flex justify-between border-t border-slate-200 pt-1 text-base font-semibold"><span>{t("সর্বমোট")}</span><span>{tk(sale.total)}</span></div>
          {s.payments.filter((p) => p.direction === "in").map((p) => <Row key={p.id} l={t("জমা ({0})", methodLabel(p.method))}>{tk(p.amount)}</Row>)}
          {sale.advanceUsed > 0 && <Row l={t("অর্ডারের অগ্রিম থেকে")}>{tk(sale.advanceUsed)}</Row>}
          {sale.salesOrderId && <Row l={t("অর্ডার")}><Link href={`/orders/${sale.salesOrderId}`} className="text-brand-700 underline">{t("দেখুন")}</Link></Row>}
          {sale.due > 0 && <Row l={t("বাকি")}><span className="font-semibold text-amber-700">{tk(sale.due)}</span></Row>}
          {sale.returnedTotal > 0 && <Row l={t("ফেরত মাল")}>{tk(sale.returnedTotal)}</Row>}
          {showCost && (
            <Row l={t("মোট লাভ (গড় কেনা দামে)")}>
              <span className={`money font-semibold ${profit < 0 ? "text-red-600" : "text-brand-700"}`}>{profit < 0 ? `-${tk(-profit)}` : tk(profit)}</span>
            </Row>
          )}
          {showCost && ret && (
            <Row l={t("ফেরতের পরে লাভ")}>
              <span className="money font-semibold">{tk(profit - ret.total + ret.cost)}</span>
            </Row>
          )}
        </div>
        {sale.note && <p className="text-sm text-slate-600">{t("নোট:")} {sale.note}</p>}
      </PageBody>
    </>
  );
}

function Row({ l, children }: { l: string; children: React.ReactNode }) {
  return <div className="flex justify-between"><span className="text-slate-600">{l}</span><span>{children}</span></div>;
}
