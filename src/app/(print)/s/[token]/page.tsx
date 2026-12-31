import { t } from "@/lib/i18n";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { initLang } from "@/lib/i18n-server";
import { partyStatement } from "@/server/parties";
import { getLogo } from "@/server/logo";
import { readToken } from "@/server/share";
import { PrintButton } from "@/components/print-button";
import { Statement } from "../../statement";

export const metadata: Metadata = { title: "Statement", robots: { index: false, follow: false } };

// গ্রাহক/সাপ্লায়ারকে পাঠানো খাতার হিসাব: লগইন লাগে না, লিংকের সই মিললে খোলে। শেষ ৯০ দিনের লেনদেন, আগেরটা জের হিসেবে।
export default async function PublicStatement({ params }: { params: Promise<{ token: string }> }) {
  await initLang();
  const { token } = await params;
  const id = readToken("s", token);
  if (!id) notFound();
  const [p] = await db.select().from(schema.parties).where(eq(schema.parties.id, id));
  if (!p) notFound();
  const [shop] = await db.select().from(schema.shops).where(eq(schema.shops.id, p.shopId));
  if (!shop || shop.suspendedAt) notFound();
  const [rows, logo] = await Promise.all([partyStatement(shop.id, id), getLogo(shop.id)]);
  const from = new Date(Date.now() - 90 * 86400_000).toISOString().slice(0, 10);
  return (
    <main className="min-h-dvh bg-slate-100 py-6 print:bg-white print:py-0">
      <div className="no-print mb-4 flex justify-center"><PrintButton label={t("🖨 প্রিন্ট / PDF")} /></div>
      <Statement shop={shop} party={p} rows={rows} logo={logo} from={rows.some((r) => r.date < from) ? from : null} />
      <p className="no-print mt-6 text-center text-xs text-slate-500">{t("NexaStock দিয়ে তৈরি হিসাব")} · nexastock.com</p>
    </main>
  );
}
