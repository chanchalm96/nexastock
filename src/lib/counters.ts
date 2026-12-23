import { sql } from "drizzle-orm";
import type { Tx } from "@/db";

export type CounterKind = "invoice" | "sale_return" | "purchase" | "purchase_return" | "receipt" | "quotation" | "sales_order" | "purchase_order";

// ট্রানজেকশনের ভেতরে পরের নম্বর নেয়। একসাথে দুইজন বিক্রি করলেও নম্বর একই হবে না।
export async function nextNumber(tx: Tx, shopId: string, kind: CounterKind): Promise<number> {
  const rows = await tx.execute<{ value: number }>(sql`
    insert into counters (shop_id, kind, value) values (${shopId}, ${kind}, 1)
    on conflict (shop_id, kind) do update set value = counters.value + 1
    returning value
  `);
  return Number(rows[0].value);
}

// পরের নম্বর কত হবে দেখা (নেয় না; একসাথে কেউ সেভ করলে আসল নম্বর আলাদা হতে পারে)
export async function peekNumber(shopId: string, kind: CounterKind): Promise<number> {
  const { db } = await import("@/db");
  const rows = await db.execute<{ value: number }>(sql`select value from counters where shop_id = ${shopId} and kind = ${kind}`);
  return Number(rows[0]?.value ?? 0) + 1;
}
