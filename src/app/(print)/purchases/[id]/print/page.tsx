import { t } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { requireCtx } from "@/lib/auth";
import { getPurchase } from "@/server/purchases";
import { getLogo } from "@/server/logo";
import { isUuid } from "@/server/ledger";
import { methodLabel } from "@/lib/business-types";
import { AutoPrint } from "../../../auto-print";
import { Receipt, printSize, type ReceiptData } from "../../../receipt";

// কেনার মেমো প্রিন্ট (দোকানের নিজের হিসাবের জন্য)
export default async function PrintPurchase({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ auto?: string; size?: string }> }) {
  const { id } = await params;
  const { auto, size: rawSize } = await searchParams;
  const ctx = await requireCtx("purchase");
  if (!isUuid(id)) notFound();
  const [p, logo] = await Promise.all([getPurchase(ctx.shop.id, id), getLogo(ctx.shop.id)]);
  if (!p) notFound();
  const pur = p.pur;
  const size = printSize(rawSize, ctx.shop.settings.printSize);
  const rows: ReceiptData["rows"] = [[t("মোট"), pur.subtotal]];
  if (pur.discount) rows.push([t("ছাড়"), -pur.discount]);
  rows.push([t("সর্বমোট"), pur.total, "bold"]);
  for (const c of p.payments) rows.push([t("দেওয়া ({0})", methodLabel(c.method)), c.amount]);
  if (pur.advanceUsed) rows.push([t("অর্ডারের অগ্রিম থেকে"), pur.advanceUsed]);
  if (pur.due) rows.push([t("দেনা"), pur.due, "bold"]);

  return (
    <main className="min-h-dvh bg-slate-100 py-6 print:bg-white print:py-0">
      <AutoPrint auto={auto === "1"} size={size} />
      {pur.voidedAt && <p className="no-print mb-4 text-center text-red-600">{t("এই কেনা বাতিল করা হয়েছে")}</p>}
      <Receipt
        r={{
          title: t("কেনা"),
          number: pur.billNo,
          date: pur.date,
          createdAt: pur.createdAt,
          shop: ctx.shop,
          party: p.party,
          items: p.items.map((i) => ({ name: i.name, qty: i.qty, price: i.price, total: i.total })),
          rows,
          note: pur.note,
          logo,
          size,
          purchase: true,
          sub: pur.supplierBillNo ? t("সাপ্লায়ারের মেমো: {0}", pur.supplierBillNo) : null,
        }}
      />
    </main>
  );
}
