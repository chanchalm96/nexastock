import { t } from "@/lib/i18n";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { initLang } from "@/lib/i18n-server";
import { getSale } from "@/server/sales";
import { getLogo } from "@/server/logo";
import { getQr } from "@/server/qr";
import { readToken } from "@/server/share";
import { PrintButton } from "@/components/print-button";
import { Receipt } from "../../receipt";
import { saleReceiptData } from "../../sale-receipt";

export const metadata: Metadata = { title: "Receipt", robots: { index: false, follow: false } };

// গ্রাহকের কাছে পাঠানো রসিদ: লগইন লাগে না, লিংকের সই মিললে তবেই খোলে
export default async function PublicReceipt({ params }: { params: Promise<{ token: string }> }) {
  await initLang();
  const { token } = await params;
  const id = readToken("r", token);
  if (!id) notFound();
  const [row] = await db.select({ shopId: schema.sales.shopId }).from(schema.sales).where(eq(schema.sales.id, id));
  if (!row) notFound();
  const [shop] = await db.select().from(schema.shops).where(eq(schema.shops.id, row.shopId));
  if (!shop || shop.suspendedAt) notFound();
  const [s, logo, qr] = await Promise.all([getSale(shop.id, id), getLogo(shop.id), getQr(shop.id)]);
  if (!s) notFound();
  return (
    <main className="min-h-dvh bg-slate-100 py-6 print:bg-white print:py-0">
      <div className="no-print mb-4 flex justify-center gap-2">
        <PrintButton label={t("🖨 প্রিন্ট / PDF")} />
      </div>
      {s.sale.voidedAt && <p className="no-print mb-4 text-center text-red-600">{t("এই বিক্রি বাতিল করা হয়েছে")}</p>}
      <div className="mx-auto w-fit rounded-lg bg-white p-3 shadow-sm print:p-0 print:shadow-none">
        <Receipt r={saleReceiptData(shop, s, logo, "80mm", qr)} />
      </div>
      <p className="no-print mt-6 text-center text-xs text-slate-500">{t("NexaStock দিয়ে তৈরি রসিদ")} · nexastock.com</p>
    </main>
  );
}
