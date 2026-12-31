import { t } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { requireCtx } from "@/lib/auth";
import { getQuotation } from "@/server/quotations";
import { getLogo } from "@/server/logo";
import { isUuid } from "@/server/ledger";
import { AutoPrint } from "../../../auto-print";
import { Receipt, printSize, type ReceiptData } from "../../../receipt";

export default async function PrintQuotation({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ auto?: string; size?: string }> }) {
  const { id } = await params;
  const { auto, size: rawSize } = await searchParams;
  const ctx = await requireCtx("sell");
  if (!isUuid(id)) notFound();
  const [r, logo] = await Promise.all([getQuotation(ctx.shop.id, id), getLogo(ctx.shop.id)]);
  if (!r) notFound();
  const q = r.quotation;
  const size = printSize(rawSize, ctx.shop.settings.printSize === "80mm" || ctx.shop.settings.printSize === "58mm" ? "a5" : ctx.shop.settings.printSize);
  const rows: ReceiptData["rows"] = [[t("মোট"), q.subtotal]];
  if (q.discount) rows.push([t("ছাড়"), -q.discount]);
  if (q.deliveryFee) rows.push([t("ডেলিভারি"), q.deliveryFee]);
  rows.push([t("সর্বমোট"), q.total, "bold"]);

  return (
    <main className="min-h-dvh bg-slate-100 py-6 print:bg-white print:py-0">
      <AutoPrint auto={auto === "1"} size={size} />
      {q.status === "cancelled" && <p className="no-print mb-4 text-center text-red-600">{t("এই কোটেশন বাতিল করা হয়েছে")}</p>}
      <Receipt
        r={{
          title: t("কোটেশন"),
          number: q.quoteNo,
          date: q.date,
          createdAt: q.createdAt,
          shop: ctx.shop,
          party: r.party,
          customerName: q.customerName,
          items: r.items.map(({ item: i }) => ({ name: i.name, qty: i.qty, unit: i.unit, price: i.price, discount: i.discount, total: i.total })),
          rows,
          note: q.note,
          logo,
          size,
          validUntil: q.validUntil,
          quote: true,
        }}
      />
    </main>
  );
}
