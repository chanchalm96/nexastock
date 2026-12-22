import { requireCtx } from "@/lib/auth";
import { readRange } from "@/components/date-filter";
import { xlsxResponse } from "@/lib/xlsx";
import { listSales } from "@/server/sales";

// বিক্রির তালিকা Excel-এ (তালিকার একই ফিল্টার)
export async function GET(req: Request) {
  const ctx = await requireCtx("viewCost");
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const { from, to } = readRange(sp, "today");
  const status = sp.status === "due" || sp.status === "paid" ? sp.status : undefined;
  const rows: (string | number)[][] = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    const { rows: page } = await listSales(ctx.shop.id, { from, to, q: sp.q, status, sellerId: sp.seller || undefined, limit: 1000, offset });
    for (const { sale: s, party, seller } of page) {
      rows.push([s.invoiceNo, s.date, party ?? s.customerName ?? "নগদ বিক্রি", seller ?? "", s.subtotal, s.discount, s.total, s.returnedTotal, s.paid, s.due, s.voidedAt ? "বাতিল" : s.due > 0 ? "বাকি" : "পরিশোধিত"]);
    }
    if (page.length < 1000) break;
  }
  return xlsxResponse(
    `nexastock-sales-${from}-${to}.xlsx`,
    [
      { label: "ইনভয়েস", type: "count" },
      { label: "তারিখ", type: "text" },
      { label: "কাস্টমার", type: "text" },
      { label: "বিক্রেতা", type: "text" },
      { label: "মোট", type: "money" },
      { label: "ছাড়", type: "money" },
      { label: "সর্বমোট", type: "money" },
      { label: "ফেরত", type: "money" },
      { label: "জমা", type: "money" },
      { label: "বাকি", type: "money" },
      { label: "অবস্থা", type: "text" },
    ],
    rows,
  );
}
