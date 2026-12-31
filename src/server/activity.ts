// কার্যকলাপের লগ: কে কখন কোন বিল বাতিল/এডিট করল, স্টক বা দাম বদলাল, সেটিংস বা কর্মচারী বদলাল।
// মূল কাজ শেষ হওয়ার পরে আলাদা করে লেখা হয়; লগ লিখতে না পারলেও মূল কাজ আটকায় না।
import { and, desc, eq, lt } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Actor } from "./types";

export type ActivityAction =
  | "sale_void"
  | "sale_edit"
  | "sale_return"
  | "purchase_void"
  | "purchase_edit"
  | "expense_void"
  | "order_cancel"
  | "stock_adjust"
  | "price_change"
  | "product_bulk"
  | "cash_adjust"
  | "cash_count"
  | "settings"
  | "member"
  | "promise";

export async function logActivity(actor: Actor, action: ActivityAction, summary: string, refId?: string | null) {
  try {
    await db.insert(schema.activityLog).values({ shopId: actor.shopId, userId: actor.userId, action, summary: summary.slice(0, 500), refId: refId ?? null });
  } catch (e) {
    console.error("activity log", e);
  }
}

export async function listActivity(shopId: string, o: { before?: Date; limit?: number; action?: string } = {}) {
  const A = schema.activityLog;
  const conds = [eq(A.shopId, shopId)];
  if (o.before) conds.push(lt(A.createdAt, o.before));
  if (o.action) conds.push(eq(A.action, o.action));
  return db
    .select({ id: A.id, action: A.action, summary: A.summary, refId: A.refId, createdAt: A.createdAt, user: schema.users.name })
    .from(A)
    .leftJoin(schema.users, eq(schema.users.id, A.userId))
    .where(and(...conds))
    .orderBy(desc(A.createdAt))
    .limit(o.limit ?? 100);
}
