import { withLang } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { readRange } from "@/components/date-filter";
import { xlsxResponse } from "@/lib/xlsx";
import { listSales } from "@/server/sales";

// বিক্রির তালিকা Excel-এ (তালিকার একই ফিল্টার)
async function handleGET(req: Request) {
  const ctx = await requireCtx("viewCost");
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const { from, to } = readRange(sp, "today");
  const status = sp.status === "due" || sp.status === "paid" ? sp.status : undefined;
  const rows: (string | number)[][] = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    const { rows: page } = await listSales(ctx.shop.id, { from, to, q: sp.q, status, sellerId: sp.seller || undefined, limit: 1000, offset });
    for (const { sale: s, party, seller } of page) {
      rows.push([s.invoiceNo, s.date, party ?? s.customerName ?? t("নগদ বিক্রি"), seller ?? "", s.subtotal, s.discount, s.total, s.returnedTotal, s.paid, s.due, s.voidedAt ? t("বাতিল") : s.due > 0 ? t("বাকি") : t("পরিশোধিত")]);
    }
    if (page.length < 1000) break;
  }
  return xlsxResponse(
    `nexastock-sales-${from}-${to}.xlsx`,
    [
      { label: t("ইনভয়েস"), type: "count" },
      { label: t("তারিখ"), type: "text" },
      { label: t("কাস্টমার"), type: "text" },
      { label: t("বিক্রেতা"), type: "text" },
      { label: t("মোট"), type: "money" },
      { label: t("ছাড়"), type: "money" },
      { label: t("সর্বমোট"), type: "money" },
      { label: t("ফেরত"), type: "money" },
      { label: t("জমা"), type: "money" },
      { label: t("বাকি"), type: "money" },
      { label: t("অবস্থা"), type: "text" },
    ],
    rows,
  );
}

export const GET = (req: Request) => withLang(() => handleGET(req));
