import { withLang } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { readRange } from "@/components/date-filter";
import { xlsxResponse } from "@/lib/xlsx";
import { listPurchases } from "@/server/purchases";

// কেনার তালিকা Excel-এ
async function handleGET(req: Request) {
  const ctx = await requireCtx("purchase");
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const { from, to } = readRange(sp);
  const rows: (string | number)[][] = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    const { rows: page } = await listPurchases(ctx.shop.id, { from, to, q: sp.q, limit: 1000, offset });
    for (const { pur: p, party } of page) {
      rows.push([p.billNo, p.supplierBillNo ?? "", p.date, party, p.subtotal, p.discount, p.total, p.paid, p.due, p.voidedAt ? t("বাতিল") : ""]);
    }
    if (page.length < 1000) break;
  }
  return xlsxResponse(
    `nexastock-purchases-${from}-${to}.xlsx`,
    [
      { label: t("বিল নং"), type: "count" },
      { label: t("সাপ্লায়ারের মেমো"), type: "text" },
      { label: t("তারিখ"), type: "text" },
      { label: t("সাপ্লায়ার"), type: "text" },
      { label: t("মোট"), type: "money" },
      { label: t("ছাড়"), type: "money" },
      { label: t("সর্বমোট"), type: "money" },
      { label: t("দেওয়া"), type: "money" },
      { label: t("বাকি"), type: "money" },
      { label: t("অবস্থা"), type: "text" },
    ],
    rows,
  );
}

export const GET = (req: Request) => withLang(() => handleGET(req));
