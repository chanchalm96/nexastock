import { t } from "@/lib/i18n";
import { and, desc, eq, lt, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { todayDhaka } from "@/lib/format";
import { ActionError } from "./errors";
import { isDate, postCash, entryDate } from "./ledger";
import type { Actor } from "./types";

const C = schema.cashEntries;

// প্রতিটা মাধ্যমে (ক্যাশ, বিকাশ...) কত টাকা আছে। before দিলে সেই তারিখের আগ পর্যন্ত।
export async function balances(shopId: string, o: { before?: string; upto?: string } = {}) {
  const conds = [eq(C.shopId, shopId)];
  if (o.before) conds.push(lt(C.date, o.before));
  if (o.upto) conds.push(lte(C.date, o.upto));
  const rows = await db
    .select({
      method: C.method,
      balance: sql<number>`sum(case when ${C.direction} = 'in' then ${C.amount} else -${C.amount} end)::float8`,
    })
    .from(C)
    .where(and(...conds))
    .groupBy(C.method);
  return Object.fromEntries(rows.map((r) => [r.method, r.balance])) as Record<string, number>;
}

// হাতে নগদ মেলানো: শুরুর নগদ, টাকা যোগ/তোলা, গুনে পার্থক্য
export async function adjustCash(
  actor: Actor,
  input: { method?: string; direction: "in" | "out"; amount: number; note?: string; date?: string },
) {
  const amount = Math.round(input.amount);
  if (!(amount > 0)) throw new ActionError(t("টাকার অংক লিখুন"));
  if (input.direction !== "in" && input.direction !== "out") throw new ActionError(t("যোগ না কমানো বেছে নিন"));
  const date = entryDate(input.date);
  await db.transaction(async (tx) => {
    await postCash(tx, actor, { date, method: input.method || "cash", direction: input.direction, amount, kind: "adjust", note: input.note?.trim() || undefined });
  });
}

export async function recentAdjustments(shopId: string, limit = 30) {
  return db
    .select()
    .from(C)
    .where(and(eq(C.shopId, shopId), eq(C.kind, "adjust")))
    .orderBy(desc(C.date), desc(C.createdAt))
    .limit(limit);
}
