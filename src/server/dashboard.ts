// দোকানের ড্যাশবোর্ডের সব সংখ্যা এক জায়গায়। সব কোয়েরিতে shop_id।
import { isLowSql, lowLimitSql } from "@/server/products";
import { and, desc, eq, gte, isNull, lte, sql, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { addDays, todayDhaka } from "@/lib/format";
import { balances } from "./cash";
import { itemSales, profitLoss } from "./reports";

const S = schema.sales;
const C = schema.cashEntries;
const P = schema.products;

async function salesTotal(shopId: string, from: string, to: string) {
  const [r] = await db
    .select({
      total: sql<number>`coalesce(sum(${S.total} - ${S.returnedTotal}), 0)::float8`,
      count: sql<number>`count(*)::int`,
    })
    .from(S)
    .where(and(eq(S.shopId, shopId), isNull(S.voidedAt), gte(S.date, from), lte(S.date, to)));
  return r;
}

export function change(now: number, before: number): number | null {
  if (!before) return null;
  return Math.round(((now - before) / before) * 100);
}

export async function shopDashboard(shopId: string, days: 7 | 30 = 7) {
  const today = todayDhaka();
  const yesterday = addDays(today, -1);
  const monthFrom = `${today.slice(0, 8)}01`;
  // গত মাসের একই সময়টুকু (১ তারিখ থেকে আজকের তারিখ পর্যন্ত)
  const dayOfMonth = Number(today.slice(8, 10));
  const lastMonthFrom = addDays(monthFrom, -1).slice(0, 8) + "01";
  const lastMonthTo = (() => {
    const lastDay = addDays(monthFrom, -1);
    const want = `${lastMonthFrom.slice(0, 8)}${String(dayOfMonth).padStart(2, "0")}`;
    return want > lastDay ? lastDay : want;
  })();
  const from = addDays(today, -(days - 1));
  const deadFrom = addDays(today, -29);

  const [tToday, tYesterday, tMonth, tLastMonth, pl, bal, partyTotals, flow, stock, low, dead, recent, topDue, top] = await Promise.all([
    salesTotal(shopId, today, today),
    salesTotal(shopId, yesterday, yesterday),
    salesTotal(shopId, monthFrom, today),
    salesTotal(shopId, lastMonthFrom, lastMonthTo),
    profitLoss(shopId, monthFrom, today),
    balances(shopId),
    db
      .select({
        receivable: sql<number>`coalesce(sum(${schema.parties.balance}) filter (where ${schema.parties.balance} > 0), 0)::float8`,
        payable: sql<number>`coalesce(-sum(${schema.parties.balance}) filter (where ${schema.parties.balance} < 0), 0)::float8`,
        customers: sql<number>`count(*) filter (where ${schema.parties.type} = 'customer')::int`,
        suppliers: sql<number>`count(*) filter (where ${schema.parties.type} = 'supplier')::int`,
      })
      .from(schema.parties)
      .where(eq(schema.parties.shopId, shopId)),
    // হাতে বসানো সমন্বয় (adjust) বাদ, শুধু ব্যবসার টাকা ঢোকা-বের হওয়া
    db
      .select({
        date: C.date,
        in: sql<number>`coalesce(sum(${C.amount}) filter (where ${C.direction} = 'in'), 0)::float8`,
        out: sql<number>`coalesce(sum(${C.amount}) filter (where ${C.direction} = 'out'), 0)::float8`,
      })
      .from(C)
      .where(and(eq(C.shopId, shopId), gte(C.date, from), lte(C.date, today), sql`${C.kind} <> 'adjust'`))
      .groupBy(C.date),
    db
      .select({
        value: sql<number>`coalesce(sum(greatest(${P.stock}, 0) * ${P.avgCost}), 0)::float8`,
        saleValue: sql<number>`coalesce(sum(greatest(${P.stock}, 0) * ${P.salePrice}), 0)::float8`,
        outOfStock: sql<number>`count(*) filter (where ${P.active} and ${P.stock} <= 0)::int`,
        products: sql<number>`count(*) filter (where ${P.active})::int`,
      })
      .from(P)
      // বন্ধ করা মালের স্টকও স্টকের দামে ধরা হয়
      .where(and(eq(P.shopId, shopId), or(eq(P.active, true), sql`${P.stock} <> 0`), eq(P.isService, false))),
    db
      .select({ id: P.id, name: P.name, stock: P.stock, unit: P.unit, lowStock: lowLimitSql.mapWith(Number) })
      .from(P)
      .where(and(eq(P.shopId, shopId), eq(P.active, true), eq(P.isService, false), isLowSql))
      .orderBy(P.stock)
      .limit(6),
    // ৩০ দিনে একবারও বিক্রি হয়নি অথচ স্টকে আছে: টাকা আটকে আছে
    db
      .select({
        count: sql<number>`count(*)::int`,
        value: sql<number>`coalesce(sum(${P.stock} * ${P.avgCost}), 0)::float8`,
      })
      .from(P)
      .where(
        and(
          eq(P.shopId, shopId),
          eq(P.active, true),
          eq(P.isService, false),
          sql`${P.stock} > 0`,
          sql`${P.createdAt} < now() - interval '30 days'`,
          sql`not exists (select 1 from sale_items i join sales s on s.id = i.sale_id where i.product_id = ${P.id} and s.shop_id = ${shopId} and s.voided_at is null and s.date >= ${deadFrom})`,
        ),
      ),
    db
      .select({
        id: S.id,
        invoiceNo: S.invoiceNo,
        date: S.date,
        total: S.total,
        due: S.due,
        returnedTotal: S.returnedTotal,
        customer: sql<string | null>`coalesce(${schema.parties.name}, ${S.customerName})`,
      })
      .from(S)
      .leftJoin(schema.parties, eq(schema.parties.id, S.partyId))
      .where(and(eq(S.shopId, shopId), isNull(S.voidedAt)))
      .orderBy(desc(S.createdAt))
      .limit(6),
    db
      .select({ id: schema.parties.id, name: schema.parties.name, phone: schema.parties.phone, balance: schema.parties.balance })
      .from(schema.parties)
      .where(and(eq(schema.parties.shopId, shopId), eq(schema.parties.type, "customer"), sql`${schema.parties.balance} > 0`))
      .orderBy(desc(schema.parties.balance))
      .limit(5),
    itemSales(shopId, monthFrom, today, 5),
  ]);

  const byDate = new Map(flow.map((f) => [f.date, f]));
  const series = Array.from({ length: days }, (_, i) => {
    const d = addDays(from, i);
    const f = byDate.get(d);
    return { date: d, in: f?.in ?? 0, out: f?.out ?? 0 };
  });

  return {
    today: { ...tToday, change: change(tToday.total, tYesterday.total) },
    month: { ...tMonth, change: change(tMonth.total, tLastMonth.total), profit: pl.net },
    balances: bal,
    parties: partyTotals[0],
    series,
    stock: stock[0],
    low,
    dead: dead[0],
    recent,
    topDue,
    top,
  };
}

// ড্যাশবোর্ডের বেছে নেওয়া সময়ের হিসাব (আজ, ৭ দিন, এই মাস, এই বছর বা নিজের তারিখ)।
// পাওনা, দেনা, স্টক এখনকার অবস্থা, তাই এখানে নেই।
export async function periodSummary(shopId: string, from: string, to: string) {
  const PU = schema.purchases;
  const [sales, pl, purchases, cash] = await Promise.all([
    db
      .select({
        total: sql<number>`coalesce(sum(${S.total} - ${S.returnedTotal}), 0)::float8`,
        count: sql<number>`count(*)::int`,
        due: sql<number>`coalesce(sum(${S.due}), 0)::float8`,
      })
      .from(S)
      .where(and(eq(S.shopId, shopId), isNull(S.voidedAt), gte(S.date, from), lte(S.date, to))),
    profitLoss(shopId, from, to),
    db
      .select({ total: sql<number>`coalesce(sum(${PU.total}), 0)::float8`, count: sql<number>`count(*)::int` })
      .from(PU)
      .where(and(eq(PU.shopId, shopId), isNull(PU.voidedAt), gte(PU.date, from), lte(PU.date, to))),
    // হাতে বসানো সমন্বয় (adjust) বাদ
    db
      .select({
        in: sql<number>`coalesce(sum(${C.amount}) filter (where ${C.direction} = 'in'), 0)::float8`,
        out: sql<number>`coalesce(sum(${C.amount}) filter (where ${C.direction} = 'out'), 0)::float8`,
        collected: sql<number>`coalesce(sum(case when ${C.kind} = 'collection' then (case when ${C.direction} = 'in' then ${C.amount} else -${C.amount} end) else 0 end), 0)::float8`,
      })
      .from(C)
      .where(and(eq(C.shopId, shopId), gte(C.date, from), lte(C.date, to), sql`${C.kind} <> 'adjust'`)),
  ]);
  return {
    sales: sales[0],
    gross: pl.gross,
    expenses: pl.expenses,
    profit: pl.net,
    purchases: purchases[0],
    cashIn: cash[0].in,
    cashOut: cash[0].out,
    collected: cash[0].collected,
  };
}
