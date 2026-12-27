import { isLowSql, lowLimitSql } from "@/server/products";
import { t } from "@/lib/i18n";
import { and, desc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { addDays, todayDhaka } from "@/lib/format";
import { balances } from "./cash";

const S = schema.sales;
const R = schema.saleReturns;
const C = schema.cashEntries;

function range(col: Parameters<typeof gte>[0], from: string, to: string) {
  return [gte(col, from), lte(col, to)];
}

export async function salesSummary(shopId: string, from: string, to: string) {
  const [s] = await db
    .select({
      count: sql<number>`count(*)::int`,
      total: sql<number>`coalesce(sum(${S.total}), 0)::float8`,
      delivery: sql<number>`coalesce(sum(${S.deliveryFee}), 0)::float8`,
      discount: sql<number>`coalesce(sum(${S.discount}), 0)::float8`,
      cost: sql<number>`coalesce(sum(${S.costTotal}), 0)::float8`,
      due: sql<number>`coalesce(sum(${S.due}), 0)::float8`,
    })
    .from(S)
    .where(and(eq(S.shopId, shopId), isNull(S.voidedAt), ...range(S.date, from, to)));
  const [r] = await db
    .select({
      total: sql<number>`coalesce(sum(${R.total}), 0)::float8`,
      cost: sql<number>`coalesce(sum(${R.costTotal}), 0)::float8`,
    })
    .from(R)
    .where(and(eq(R.shopId, shopId), ...range(R.date, from, to)));
  return { ...s, returns: r.total, returnsCost: r.cost };
}

export async function profitLoss(shopId: string, from: string, to: string) {
  const s = await salesSummary(shopId, from, to);
  const E = schema.expenses;
  const exp = await db
    .select({ category: schema.expenseCategories.name, total: sql<number>`sum(${E.amount})::float8` })
    .from(E)
    .leftJoin(schema.expenseCategories, eq(schema.expenseCategories.id, E.categoryId))
    .where(and(eq(E.shopId, shopId), isNull(E.voidedAt), ...range(E.date, from, to)))
    .groupBy(schema.expenseCategories.name)
    .orderBy(desc(sql`sum(${E.amount})`));
  const expenses = exp.reduce((a, e) => a + e.total, 0);
  // আদায়ে দেওয়া ছাড়ও খরচের মতো (টাকা কম পাওয়া গেল)
  const PP = schema.partyPayments;
  const [disc] = await db
    .select({ total: sql<number>`coalesce(sum(${PP.discount}) filter (where ${PP.direction} = 'in'), 0)::float8` })
    .from(PP)
    .where(and(eq(PP.shopId, shopId), ...range(PP.date, from, to)));
  const netSales = s.total - s.returns;
  const cogs = s.cost - s.returnsCost;
  // বিলের লাভের মতোই: ডেলিভারি চার্জ লাভে ধরা হয় না (বিলের লাভ = সর্বমোট - ডেলিভারি - কেনা দাম)
  const gross = netSales - s.delivery - cogs;
  return {
    ...s,
    netSales,
    cogs,
    gross,
    expenses,
    expenseRows: exp,
    collectionDiscount: disc.total,
    net: gross - expenses - disc.total,
  };
}

export async function itemSales(shopId: string, from: string, to: string, limit = 100) {
  const I = schema.saleItems;
  return db
    .select({
      productId: I.productId,
      name: I.name,
      qty: sql<number>`sum(${I.qty} - ${I.returnedQty})::float8`,
      // বিলের ছাড় লাইনের টাকার অনুপাতে ভাগ করে (ফেরতেও একই নিয়ম), তাই প্রোডাক্ট অনুযায়ী লাভের যোগফল বিলের লাভের সমান
      revenue: sql<number>`sum(round(${I.total} * (${I.qty} - ${I.returnedQty}) / nullif(${I.qty}, 0) * greatest(0, least(1, (${S.subtotal} - ${S.discount})::float8 / nullif(${S.subtotal}, 0)))))::float8`,
      cost: sql<number>`sum(round((${I.qty} - ${I.returnedQty}) * ${I.unitCost}))::float8`,
    })
    .from(I)
    .innerJoin(S, eq(S.id, I.saleId))
    .where(and(eq(S.shopId, shopId), isNull(S.voidedAt), ...range(S.date, from, to)))
    .groupBy(I.productId, I.name)
    .orderBy(desc(sql`sum(${I.total})`))
    .limit(limit);
}

const KIND_LABEL: Record<string, string> = {
  sale: "বিক্রি",
  sale_return: "বিক্রি ফেরত",
  collection: "বাকি আদায়",
  purchase: "কেনা",
  purchase_return: "কেনা ফেরত",
  supplier_payment: "সাপ্লায়ারকে দেওয়া",
  expense: "খরচ",
  order_advance: "অর্ডারের অগ্রিম",
  adjust: "ক্যাশ সমন্বয়",
};
export const cashKindLabel = (k: string) => (KIND_LABEL[k] ? t(KIND_LABEL[k]) : k);

// দিনের হিসাব: শুরুর টাকা, সারাদিনের প্রতিটা টাকা ঢোকা/বের হওয়া, শেষের টাকা
export async function dayBook(shopId: string, date: string) {
  const [opening, entries, sales, purchases] = await Promise.all([
    balances(shopId, { before: date }),
    db
      .select({
        e: C,
        party: schema.parties.name,
        invoiceNo: S.invoiceNo,
        billNo: schema.purchases.billNo,
        returnNo: R.returnNo,
        purchaseReturnNo: schema.purchaseReturns.returnNo,
        receiptNo: schema.partyPayments.receiptNo,
        expenseCategory: schema.expenseCategories.name,
      })
      .from(C)
      .leftJoin(schema.parties, eq(schema.parties.id, C.partyId))
      .leftJoin(S, eq(S.id, C.refId))
      .leftJoin(schema.purchases, eq(schema.purchases.id, C.refId))
      .leftJoin(R, eq(R.id, C.refId))
      .leftJoin(schema.purchaseReturns, eq(schema.purchaseReturns.id, C.refId))
      .leftJoin(schema.partyPayments, eq(schema.partyPayments.id, C.refId))
      .leftJoin(schema.expenses, eq(schema.expenses.id, C.refId))
      .leftJoin(schema.expenseCategories, eq(schema.expenseCategories.id, schema.expenses.categoryId))
      .where(and(eq(C.shopId, shopId), eq(C.date, date)))
      .orderBy(C.createdAt),
    salesSummary(shopId, date, date),
    db
      .select({ count: sql<number>`count(*)::int`, total: sql<number>`coalesce(sum(${schema.purchases.total}),0)::float8`, due: sql<number>`coalesce(sum(${schema.purchases.due}),0)::float8` })
      .from(schema.purchases)
      .where(and(eq(schema.purchases.shopId, shopId), isNull(schema.purchases.voidedAt), eq(schema.purchases.date, date))),
  ]);
  const methods = new Set([...Object.keys(opening), ...entries.map((r) => r.e.method)]);
  const perMethod = [...methods].map((m) => {
    const ins = entries.filter((r) => r.e.method === m && r.e.direction === "in").reduce((s, r) => s + r.e.amount, 0);
    const outs = entries.filter((r) => r.e.method === m && r.e.direction === "out").reduce((s, r) => s + r.e.amount, 0);
    const open = opening[m] ?? 0;
    return { method: m, opening: open, in: ins, out: outs, closing: open + ins - outs };
  });
  perMethod.sort((a, b) => (a.method === "cash" ? -1 : b.method === "cash" ? 1 : a.method.localeCompare(b.method)));
  return {
    date,
    entries: entries.map((r) => ({
      ...r.e,
      party: r.party,
      ref:
        r.e.kind === "sale" && r.invoiceNo ? `#${r.invoiceNo}` :
        r.e.kind === "purchase" && r.billNo ? `#${r.billNo}` :
        r.e.kind === "sale_return" && r.returnNo ? `#${r.returnNo}` :
        r.e.kind === "purchase_return" && r.purchaseReturnNo ? `#${r.purchaseReturnNo}` :
        (r.e.kind === "collection" || r.e.kind === "supplier_payment") && r.receiptNo ? `রসিদ #${r.receiptNo}` :
        r.e.kind === "expense" ? r.expenseCategory ?? "" :
        r.e.kind === "order_advance" ? r.e.note ?? "" : "",
    })),
    perMethod,
    sales,
    purchases: purchases[0],
  };
}

export async function dashboard(shopId: string) {
  const today = todayDhaka();
  const monthFrom = `${today.slice(0, 8)}01`;
  const weekFrom = addDays(today, -6);
  const [todaySales, month, bal, parties, low, daily, top] = await Promise.all([
    salesSummary(shopId, today, today),
    profitLoss(shopId, monthFrom, today),
    balances(shopId),
    db
      .select({
        receivable: sql<number>`coalesce(sum(${schema.parties.balance}) filter (where ${schema.parties.balance} > 0), 0)::float8`,
        payable: sql<number>`coalesce(-sum(${schema.parties.balance}) filter (where ${schema.parties.balance} < 0), 0)::float8`,
      })
      .from(schema.parties)
      .where(eq(schema.parties.shopId, shopId)),
    db
      .select({ id: schema.products.id, name: schema.products.name, stock: schema.products.stock, unit: schema.products.unit })
      .from(schema.products)
      .where(
        and(
          eq(schema.products.shopId, shopId),
          eq(schema.products.active, true),
          eq(schema.products.isService, false),
          isLowSql,
        ),
      )
      .orderBy(schema.products.stock)
      .limit(8),
    db
      .select({ date: S.date, total: sql<number>`sum(${S.total} - ${S.returnedTotal})::float8` })
      .from(S)
      .where(and(eq(S.shopId, shopId), isNull(S.voidedAt), ...range(S.date, weekFrom, today)))
      .groupBy(S.date),
    itemSales(shopId, monthFrom, today, 5),
  ]);
  const byDate = new Map(daily.map((d) => [d.date, d.total]));
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(weekFrom, i);
    return { date: d, total: byDate.get(d) ?? 0 };
  });
  return { today: todaySales, month, balances: bal, ...parties[0], low, week, top };
}
