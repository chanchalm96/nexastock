import { requireCtx } from "@/lib/auth";
import { readRange } from "@/components/date-filter";
import { methodLabel } from "@/lib/business-types";
import { xlsxResponse } from "@/lib/xlsx";
import { listExpenses } from "@/server/expenses";

// খরচের তালিকা Excel-এ
export async function GET(req: Request) {
  const ctx = await requireCtx("expense");
  const { from, to } = readRange(Object.fromEntries(new URL(req.url).searchParams));
  const list = await listExpenses(ctx.shop.id, { from, to, limit: 20000 });
  const rows = list.rows.map(({ e, category }) => [e.date, category ?? "", e.note ?? "", methodLabel(e.method), e.amount, e.voidedAt ? "বাতিল" : ""]);
  return xlsxResponse(
    `nexastock-expenses-${from}-${to}.xlsx`,
    [
      { label: "তারিখ", type: "text" },
      { label: "খাত", type: "text" },
      { label: "বিবরণ", type: "text" },
      { label: "মাধ্যম", type: "text" },
      { label: "টাকা", type: "money" },
      { label: "অবস্থা", type: "text" },
    ],
    rows,
  );
}
