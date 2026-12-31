import { withLang } from "@/lib/i18n-server";
import { can } from "@/lib/permissions";
import { createExpense, getExpenseCategories, listExpenses } from "@/server/expenses";
import { appJson } from "@/server/app-api";

// খরচের খাত আর সাম্প্রতিক খরচ
async function handleGET(req: Request) {
  const sp = new URL(req.url).searchParams;
  return appJson(async (ctx) => {
    const [cats, rows] = await Promise.all([
      getExpenseCategories(ctx.shop.id),
      listExpenses(ctx.shop.id, { from: sp.get("from") ?? undefined, to: sp.get("to") ?? undefined, limit: 100 }),
    ]);
    return {
      categories: cats.map((c) => ({ id: c.id, name: c.name })),
      total: rows.total,
      items: rows.rows.map((r) => ({ id: r.e.id, date: r.e.date, amount: r.e.amount, method: r.e.method, note: r.e.note, category: r.category, voided: !!r.e.voidedAt })),
    };
  }, "expense");
}

// খরচ লেখা (একই client_key আবার এলে আগেরটা ফেরত)
async function handlePOST(req: Request) {
  const body = (await req.json()) as { clientKey: string; date?: string; categoryId?: string | null; amount: number; method?: string; note?: string | null };
  return appJson(
    async (ctx) => {
      if (!can(ctx.role, "viewCost")) body.date = undefined;
      const e = await createExpense({ shopId: ctx.shop.id, userId: ctx.user.id }, body);
      return { id: e.id, date: e.date, amount: e.amount };
    },
    "expense",
    { write: true },
  );
}

export const GET = (req: Request) => withLang(() => handleGET(req));
export const POST = (req: Request) => withLang(() => handlePOST(req));
