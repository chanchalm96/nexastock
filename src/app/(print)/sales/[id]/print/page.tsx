import { t } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { requireCtx } from "@/lib/auth";
import { getSale } from "@/server/sales";
import { getLogo } from "@/server/logo";
import { isUuid } from "@/server/ledger";
import { methodLabel } from "@/lib/business-types";
import { AutoPrint } from "../../../auto-print";
import { Receipt, printSize, type ReceiptData } from "../../../receipt";

export default async function PrintSale({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ auto?: string; size?: string }> }) {
  const { id } = await params;
  const { auto, size: rawSize } = await searchParams;
  const ctx = await requireCtx("sell");
  if (!isUuid(id)) notFound();
  const [s, logo] = await Promise.all([getSale(ctx.shop.id, id), getLogo(ctx.shop.id)]);
  if (!s) notFound();
  const size = printSize(rawSize, ctx.shop.settings.printSize);
  const sale = s.sale;
  const rows: ReceiptData["rows"] = [[t("মোট"), sale.subtotal]];
  if (sale.discount) rows.push([t("ছাড়"), -sale.discount]);
  if (sale.deliveryFee) rows.push([t("ডেলিভারি"), sale.deliveryFee]);
  rows.push([t("সর্বমোট"), sale.total, "bold"]);
  for (const p of s.payments.filter((p) => p.direction === "in")) rows.push([t("জমা ({0})", methodLabel(p.method)), p.amount]);
  if (sale.advanceUsed) rows.push([t("অগ্রিম থেকে"), sale.advanceUsed]);
  if (sale.due) rows.push([t("বাকি"), sale.due, "bold"]);
  if (s.party && s.party.balance > 0) rows.push([t("মোট পাওনা (আগের সহ)"), s.party.balance]);

  return (
    <main className="min-h-dvh bg-slate-100 py-6 print:bg-white print:py-0">
      <AutoPrint auto={auto === "1"} size={size} />
      {sale.voidedAt && <p className="no-print mb-4 text-center text-red-600">{t("এই বিক্রি বাতিল করা হয়েছে")}</p>}
      <Receipt
        r={{
          title: t("ইনভয়েস"),
          number: sale.invoiceNo,
          date: sale.date,
          createdAt: sale.createdAt,
          shop: ctx.shop,
          party: s.party,
          customerName: sale.customerName,
          items: s.items.map((i) => ({ name: i.name, qty: i.qty, unit: i.unit, price: i.price, discount: i.discount, total: i.total })),
          rows,
          note: sale.note,
          logo,
          size,
        }}
      />
    </main>
  );
}
