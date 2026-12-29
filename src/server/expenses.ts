import { t } from "@/lib/i18n";
import { and, asc, desc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { todayDhaka } from "@/lib/format";
import { ActionError, onceMoreIfClash } from "./errors";
import { isDate, isUuid, postCash, entryDate } from "./ledger";
import type { Actor } from "./types";
import { logActivity } from "./activity";

const E = schema.expenses;

export async function getExpenseCategories(shopId: string) {
  return db.select().from(schema.expenseCategories).where(eq(schema.expenseCategories.shopId, shopId)).orderBy(asc(schema.expenseCategories.name));
}

export async function addExpenseCategory(actor: Actor, name: string) {
  const n = name.trim();
  if (!n) throw new ActionError(t("খরচের খাতের নাম লিখুন"));
  const [c] = await db.insert(schema.expenseCategories).values({ shopId: actor.shopId, name: n }).onConflictDoNothing().returning();
  if (!c) throw new ActionError(t("এই নামে খাত আগেই আছে"));
  return c;
}

export async function createExpense(
  actor: Actor,
  input: { clientKey: string; date?: string; categoryId?: string | null; amount: number; method?: string; note?: string | null },
) {
  if (!isUuid(input.clientKey)) throw new ActionError(t("ফর্মটা আবার খুলুন"));
  const amount = Math.round(input.amount);
  if (!(amount > 0)) throw new ActionError(t("টাকার অংক লিখুন"));
  const date = entryDate(input.date);
  return onceMoreIfClash(() => db.transaction(async (tx) => {
    const [dup] = await tx.select().from(E).where(and(eq(E.shopId, actor.shopId), eq(E.clientKey, input.clientKey)));
    if (dup) return dup;
    let categoryId: string | null = null;
    if (input.categoryId) {
      const [c] = await tx
        .select()
        .from(schema.expenseCategories)
        .where(and(eq(schema.expenseCategories.id, input.categoryId), eq(schema.expenseCategories.shopId, actor.shopId)));
      if (!c) throw new ActionError(t("খাত পাওয়া যায়নি"));
      categoryId = c.id;
    }
    const [e] = await tx
      .insert(E)
      .values({
        shopId: actor.shopId,
        date,
        categoryId,
        amount,
        method: input.method || "cash",
        note: input.note?.trim() || null,
        clientKey: input.clientKey,
        createdBy: actor.userId,
      })
      .returning();
    await postCash(tx, actor, { date, method: e.method, direction: "out", amount, kind: "expense", refId: e.id, note: e.note ?? undefined });
    return e;
  }));
}

// খরচ বাতিল: টাকা আবার ক্যাশে ফেরত আসে (উল্টো এন্ট্রি), খরচটা তালিকায় কাটা দাগে থাকে
async function voidExpenseInner(actor: Actor, expenseId: string) {
  return db.transaction(async (tx) => {
    const [e] = await tx
      .select()
      .from(E)
      .where(and(eq(E.id, expenseId), eq(E.shopId, actor.shopId)))
      .for("update");
    if (!e) throw new ActionError(t("খরচ পাওয়া যায়নি"));
    if (e.voidedAt) throw new ActionError(t("এই খরচ আগেই বাতিল করা হয়েছে"));
    const cash = await tx
      .select()
      .from(schema.cashEntries)
      .where(and(eq(schema.cashEntries.shopId, actor.shopId), eq(schema.cashEntries.refId, e.id), eq(schema.cashEntries.kind, "expense")));
    for (const c of cash) {
      await postCash(tx, actor, { date: todayDhaka(), method: c.method, direction: c.direction === "in" ? "out" : "in", amount: c.amount, kind: "expense", refId: e.id, note: "খরচ বাতিল" });
    }
    await tx.update(E).set({ voidedAt: new Date(), voidedBy: actor.userId }).where(eq(E.id, e.id));
  });
}

export async function listExpenses(shopId: string, o: { from?: string; to?: string; categoryId?: string; limit?: number } = {}) {
  const conds = [eq(E.shopId, shopId)];
  if (o.from) conds.push(gte(E.date, o.from));
  if (o.to) conds.push(lte(E.date, o.to));
  if (o.categoryId) conds.push(eq(E.categoryId, o.categoryId));
  const where = and(...conds);
  const rows = await db
    .select({ e: E, category: schema.expenseCategories.name })
    .from(E)
    .leftJoin(schema.expenseCategories, eq(schema.expenseCategories.id, E.categoryId))
    .where(where)
    .orderBy(desc(E.date), desc(E.createdAt))
    .limit(o.limit ?? 500);
  const byCategory = await db
    .select({ category: schema.expenseCategories.name, total: sql<number>`sum(${E.amount})::float8` })
    .from(E)
    .leftJoin(schema.expenseCategories, eq(schema.expenseCategories.id, E.categoryId))
    .where(and(where, isNull(E.voidedAt)))
    .groupBy(schema.expenseCategories.name)
    .orderBy(desc(sql`sum(${E.amount})`));
  return { rows, byCategory, total: byCategory.reduce((s, c) => s + c.total, 0) };
}

export async function voidExpense(actor: Actor, expenseId: string) {
  await voidExpenseInner(actor, expenseId);
  const [e] = await db.select({ amount: E.amount, note: E.note }).from(E).where(and(eq(E.id, expenseId), eq(E.shopId, actor.shopId)));
  if (e) await logActivity(actor, "expense_void", `খরচ বাতিল (${(e.amount / 100).toFixed(2)} টাকা${e.note ? `, ${e.note}` : ""})`, expenseId);
}
