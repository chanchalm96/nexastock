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
import { ShareButtons } from "@/components/share-buttons";
import { saleShareText, shareUrl } from "@/server/share";

export default async function SalePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; change?: string; late?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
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
  // কাস্টমারকে WhatsApp-এ রসিদ: বিলের সারাংশ আর লগইন ছাড়া খোলা যায় এমন রসিদের লিংক
  const receiptUrl = await shareUrl("r", sale.id);
  const shareText = saleShareText({
    shop: ctx.shop,
    invoiceNo: sale.invoiceNo,
    date: sale.date,
    partyName: s.party?.name ?? sale.customerName,
    items: s.items.map((i) => ({ name: i.name, qty: i.qty, total: i.total })),
    total: sale.total,
    paid: s.payments.filter((p) => p.direction === "in").reduce((a, p) => a + p.amount, 0) + sale.advanceUsed,
    due: sale.due,
    balance: s.party?.balance,
    url: receiptUrl,
  });
  const share = !sale.voidedAt && <ShareButtons phone={s.party?.phone} text={shareText} url={receiptUrl} title={t("ইনভয়েস #{0}", toBn(sale.invoiceNo))} />;

  return (
    <>
      <PageHeader
        title={t("বিক্রি #{0}", toBn(sale.invoiceNo))}
        sub={`${dateText(sale.date)} · ${timeText(sale.createdAt)}${s.seller ? ` · ${s.seller}` : ""}`}
        back="/sales"
        actions={
          <>
            <a href={`/sales/${sale.id}/print`} target="_blank" className="btn-secondary">{t("🖨 প্রিন্ট")}</a>
            {!sp.saved && share}
            {canReturn && <Link href={`/returns/new?sale=${sale.id}`} className="btn-secondary">{t("মাল ফেরত")}</Link>}
            {canEditSale(sale) && can(ctx.role, "deleteRecords") && <Link href={`/sales/${sale.id}/edit`} className="btn-secondary">{t("এডিট")}</Link>}
            {!sale.voidedAt && can(ctx.role, "deleteRecords") && sale.returnedTotal === 0 && <VoidButton id={sale.id} />}
          </>
        }
      />
      <PageBody className="max-w-3xl space-y-4">
      {sp.saved && (
        // নতুন বিক্রির পাতা থেকে সেভ হয়ে এলে: সেভ হওয়ার খবর আর পরের বিক্রি শুরুর বোতাম
        <div className="no-print flex flex-wrap items-center gap-3 rounded-2xl bg-brand-50 p-4">
          <span className="text-2xl text-brand-700">✓</span>
          <div className="min-w-[12rem] flex-1">
            <div className="font-semibold text-brand-700">{sp.saved === "edit" ? t("বিক্রি #{0} এডিট হয়েছে", toBn(sale.invoiceNo)) : t("বিক্রি #{0} সেভ হয়েছে", toBn(sale.invoiceNo))}</div>
            {Number(sp.change) > 0 && <div className="text-lg font-bold text-amber-700">{t("কাস্টমারকে ফেরত দিন")} {tk(Number(sp.change))}</div>}
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            {share}
            <Link href="/sales/new" className="btn-primary" autoFocus>{t("+ নতুন বিক্রি")}</Link>
          </div>
          {sp.late && (
            <p className="w-full rounded-lg bg-red-50 p-3 text-sm text-red-700">{t("নেট সমস্যার সময় এই বিক্রিটা আগেই সেভ হয়ে গিয়েছিল, তাই পরে করা বদলগুলো এতে নেই। বিস্তারিত দেখে দরকার হলে বাকিটা নতুন বিক্রি হিসেবে লিখুন।")}</p>
          )}
        </div>
      )}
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
