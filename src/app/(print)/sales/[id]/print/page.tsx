import { t } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { requireCtx } from "@/lib/auth";
import { getSale } from "@/server/sales";
import { getLogo } from "@/server/logo";
import { getQr } from "@/server/qr";
import { isUuid } from "@/server/ledger";
import { AutoPrint } from "../../../auto-print";
import { Receipt, printSize } from "../../../receipt";
import { saleReceiptData } from "../../../sale-receipt";

export default async function PrintSale({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ auto?: string; size?: string }> }) {
  const { id } = await params;
  const { auto, size: rawSize } = await searchParams;
  const ctx = await requireCtx("sell");
  if (!isUuid(id)) notFound();
  const [s, logo, qr] = await Promise.all([getSale(ctx.shop.id, id), getLogo(ctx.shop.id), getQr(ctx.shop.id)]);
  if (!s) notFound();
  const size = printSize(rawSize, ctx.shop.settings.printSize);

  return (
    <main className="min-h-dvh bg-slate-100 py-6 print:bg-white print:py-0">
      <AutoPrint auto={auto === "1"} size={size} />
      {s.sale.voidedAt && <p className="no-print mb-4 text-center text-red-600">{t("এই বিক্রি বাতিল করা হয়েছে")}</p>}
      <Receipt r={saleReceiptData(ctx.shop, s, logo, size, qr)} />
    </main>
  );
}
