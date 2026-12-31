// নতুন দোকানের শুরুর চেকলিস্ট: কোন ধাপ হয়ে গেছে (ডাটাবেসে আলাদা কিছু রাখে না, এখনকার অবস্থা থেকে)
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";

export type SetupStep = { key: "products" | "cash" | "sale" | "logo" | "code"; done: boolean };

export async function setupSteps(shopId: string, userId: string): Promise<SetupStep[]> {
  const one = (q: Promise<{ n: number }[]>) => q.then((r) => (r[0]?.n ?? 0) > 0);
  const [products, cash, sale, logo, user] = await Promise.all([
    one(db.select({ n: sql<number>`count(*)::int` }).from(schema.products).where(eq(schema.products.shopId, shopId))),
    one(db.select({ n: sql<number>`count(*)::int` }).from(schema.cashEntries).where(and(eq(schema.cashEntries.shopId, shopId), sql`${schema.cashEntries.kind} <> 'sale'`))),
    one(db.select({ n: sql<number>`count(*)::int` }).from(schema.sales).where(eq(schema.sales.shopId, shopId))),
    one(db.select({ n: sql<number>`count(*)::int` }).from(schema.shopLogos).where(eq(schema.shopLogos.shopId, shopId))),
    db.select({ code: schema.users.recoveryHash }).from(schema.users).where(eq(schema.users.id, userId)),
  ]);
  return [
    { key: "products", done: products },
    { key: "cash", done: cash },
    { key: "sale", done: sale },
    { key: "logo", done: logo },
    { key: "code", done: !!user[0]?.code },
  ];
}
