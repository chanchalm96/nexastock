import { withLang } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { readRange } from "@/components/date-filter";
import { methodLabel } from "@/lib/business-types";
import { xlsxResponse } from "@/lib/xlsx";
import { listExpenses } from "@/server/expenses";

// খরচের তালিকা Excel-এ
async function handleGET(req: Request) {
  const ctx = await requireCtx("expense");
  const { from, to } = readRange(Object.fromEntries(new URL(req.url).searchParams));
  const list = await listExpenses(ctx.shop.id, { from, to, limit: 20000 });
  const rows = list.rows.map(({ e, category }) => [e.date, category ?? "", e.note ?? "", methodLabel(e.method), e.amount, e.voidedAt ? t("বাতিল") : ""]);
  return xlsxResponse(
    `nexastock-expenses-${from}-${to}.xlsx`,
    [
      { label: t("তারিখ"), type: "text" },
      { label: t("খাত"), type: "text" },
      { label: t("বিবরণ"), type: "text" },
      { label: t("মাধ্যম"), type: "text" },
      { label: t("টাকা"), type: "money" },
      { label: t("অবস্থা"), type: "text" },
    ],
    rows,
  );
}

export const GET = (req: Request) => withLang(() => handleGET(req));
