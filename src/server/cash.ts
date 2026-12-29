import { t } from "@/lib/i18n";
import { and, desc, eq, lt, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { todayDhaka } from "@/lib/format";
import { ActionError } from "./errors";
import { isDate, postCash, entryDate } from "./ledger";
import type { Actor } from "./types";
import { logActivity } from "./activity";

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
async function adjustCashInner(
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

export async function adjustCash(actor: Actor, input: { method?: string; direction: "in" | "out"; amount: number; note?: string; date?: string }) {
  await adjustCashInner(actor, input);
  await logActivity(actor, "cash_adjust", `${input.method && input.method !== "cash" ? input.method : "নগদ"} ${input.direction === "in" ? "যোগ" : "তোলা"} ${(Math.round(input.amount) / 100).toFixed(2)} টাকা${input.note?.trim() ? ` (${input.note.trim()})` : ""}`);
}

// দিনশেষে নগদ গুনে মেলানো: হিসাবে কত থাকার কথা, গুনে কত পাওয়া গেল, পার্থক্য।
// "হিসাব ঠিক করুন" বাছলে পার্থক্যটা নগদ সমন্বয় হিসেবে বসে (উল্টো এন্ট্রির নিয়মে, কিছু মোছে না)।
export async function recordCashCount(actor: Actor, input: { counted: number; method?: string; note?: string; adjust?: boolean }) {
  const counted = Math.round(input.counted);
  if (!Number.isFinite(counted) || counted < 0) throw new ActionError(t("গোনা টাকার অংক লিখুন"));
  const method = input.method || "cash";
  const date = todayDhaka();
  const note = input.note?.trim().slice(0, 200) || null;
  const row = await db.transaction(async (tx) => {
    const [b] = await tx
      .select({ v: sql<number>`coalesce(sum(case when ${C.direction} = 'in' then ${C.amount} else -${C.amount} end), 0)::float8` })
      .from(C)
      .where(and(eq(C.shopId, actor.shopId), eq(C.method, method)));
    const expected = Math.round(b?.v ?? 0);
    const diff = counted - expected;
    const adjusted = !!input.adjust && diff !== 0;
    if (adjusted) {
      await postCash(tx, actor, { date, method, direction: diff > 0 ? "in" : "out", amount: Math.abs(diff), kind: "adjust", note: `গুনে মেলানো${note ? `: ${note}` : ""}` });
    }
    const [r] = await tx
      .insert(schema.cashCounts)
      .values({ shopId: actor.shopId, date, method, expected, counted, diff, adjusted, note, createdBy: actor.userId })
      .returning();
    return r;
  });
  await logActivity(actor, "cash_count", `নগদ গোনা: হিসাবে ${(row.expected / 100).toFixed(2)}, গুনে ${(row.counted / 100).toFixed(2)}, পার্থক্য ${(row.diff / 100).toFixed(2)} টাকা${row.adjusted ? " (হিসাব ঠিক করা হয়েছে)" : ""}`, row.id);
  return row;
}

export async function recentCashCounts(shopId: string, limit = 20) {
  const K = schema.cashCounts;
  return db
    .select({ id: K.id, date: K.date, method: K.method, expected: K.expected, counted: K.counted, diff: K.diff, adjusted: K.adjusted, note: K.note, createdAt: K.createdAt, user: schema.users.name })
    .from(K)
    .leftJoin(schema.users, eq(schema.users.id, K.createdBy))
    .where(eq(K.shopId, shopId))
    .orderBy(desc(K.createdAt))
    .limit(limit);
}
