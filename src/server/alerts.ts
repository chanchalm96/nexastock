// ঘণ্টার মতো ছোট খবর (অ্যাপের ভেতরেই, SMS/পুশ নয়)। ডাটাবেসে আলাদা টেবিল লাগে না: প্রতিবার এখনকার অবস্থা দেখে বানায়,
// কোনটা দেখা হয়েছে সেটা ব্রাউজারে মনে থাকে (sig বদলালে আবার নতুন দেখায়)।
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { addDays, todayDhaka } from "@/lib/format";
import { isLowSql } from "./products";

export type Alert = { key: string; sig: string; kind: "out" | "low" | "olddue" | "sub" | "code"; count?: number; amount?: number; days?: number; href: string };

const P = schema.products;
const T = schema.parties;

export async function shopAlerts(shopId: string, o: { stock: boolean; dues: boolean }): Promise<Alert[]> {
  const today = todayDhaka();
  const old = addDays(today, -30);
  const out: Alert[] = [];
  const [stock, dues] = await Promise.all([
    o.stock
      ? db
          .select({
            out: sql<number>`count(*) filter (where not ${P.isService} and ${P.stock} <= 0)::int`,
            low: sql<number>`count(*) filter (where ${P.stock} > 0 and ${isLowSql})::int`,
          })
          .from(P)
          .where(and(eq(P.shopId, shopId), eq(P.active, true)))
      : Promise.resolve([]),
    // ৩০ দিনের বেশি কোনো লেনদেন নেই অথচ বাকি আছে এমন কাস্টমার
    o.dues
      ? db
          .select({
            count: sql<number>`count(*)::int`,
            amount: sql<number>`coalesce(sum(${T.balance}), 0)::float8`,
          })
          .from(T)
          .where(
            and(
              eq(T.shopId, shopId),
              eq(T.type, "customer"),
              sql`${T.balance} > 0`,
              sql`not exists (select 1 from party_ledger l where l.party_id = ${T.id} and l.shop_id = ${shopId} and l.date >= ${old})`,
            ),
          )
      : Promise.resolve([]),
  ]);
  const s = stock[0];
  if (s?.out) out.push({ key: "out", sig: `out:${s.out}`, kind: "out", count: s.out, href: "/products?low=1" });
  if (s?.low) out.push({ key: "low", sig: `low:${s.low}`, kind: "low", count: s.low, href: "/products?low=1" });
  const d = dues[0];
  if (d?.count) out.push({ key: "olddue", sig: `olddue:${d.count}:${d.amount}`, kind: "olddue", count: d.count, amount: d.amount, href: "/dues?side=receivable" });
  return out;
}
