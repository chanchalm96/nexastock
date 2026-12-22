import { requireCtx } from "@/lib/auth";
import { readRange } from "@/components/date-filter";
import { xlsxResponse } from "@/lib/xlsx";
import { listPurchases } from "@/server/purchases";

// কেনার তালিকা Excel-এ
export async function GET(req: Request) {
  const ctx = await requireCtx("purchase");
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const { from, to } = readRange(sp);
  const rows: (string | number)[][] = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    const { rows: page } = await listPurchases(ctx.shop.id, { from, to, q: sp.q, limit: 1000, offset });
    for (const { pur: p, party } of page) {
      rows.push([p.billNo, p.supplierBillNo ?? "", p.date, party, p.subtotal, p.discount, p.total, p.paid, p.due, p.voidedAt ? "বাতিল" : ""]);
    }
    if (page.length < 1000) break;
  }
  return xlsxResponse(
    `nexastock-purchases-${from}-${to}.xlsx`,
    [
      { label: "বিল নং", type: "count" },
      { label: "সাপ্লায়ারের মেমো", type: "text" },
      { label: "তারিখ", type: "text" },
      { label: "সাপ্লায়ার", type: "text" },
      { label: "মোট", type: "money" },
      { label: "ছাড়", type: "money" },
      { label: "সর্বমোট", type: "money" },
      { label: "দেওয়া", type: "money" },
      { label: "বাকি", type: "money" },
      { label: "অবস্থা", type: "text" },
    ],
    rows,
  );
}
