import { withLang } from "@/lib/i18n-server";
import { requireCtx } from "@/lib/auth";
import { readRange } from "@/components/date-filter";
import { xlsxResponse } from "@/lib/xlsx";
import { isTableReport, reportTable } from "@/server/report-tables";

async function handleGET(req: Request) {
  const ctx = await requireCtx("reports");
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const tab = isTableReport(sp.tab) ? sp.tab : "items";
  const { from, to } = readRange(sp);
  const t = await reportTable(ctx.shop.id, tab, from, to);
  const rows = t.rows.map((r) => r.cells);
  if (t.total) rows.push(t.total);
  return xlsxResponse(`nexastock-${tab}-${from}-${to}.xlsx`, t.columns, rows);
}

export const GET = (req: Request) => withLang(() => handleGET(req));
