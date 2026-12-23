import { t } from "@/lib/i18n";
// টেবিল আকারের রিপোর্ট: একই হিসাব পেজে দেখানো আর Excel-এ নামানো দুই কাজেই লাগে
import { and, desc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { methodLabel } from "@/lib/business-types";
import { cashKindLabel, itemSales } from "./reports";

export type Cell = string | number;
export type ColType = "text" | "money" | "qty" | "count";
export type ReportTable = {
  title: string;
  columns: { label: string; type: ColType }[];
  rows: { cells: Cell[]; href?: string }[];
  total?: Cell[]; // শেষের যোগফলের সারি
};

export const TABLE_REPORTS = {
  items: "প্রোডাক্ট অনুযায়ী বিক্রি",
  customers: "কাস্টমার অনুযায়ী বিক্রি",
  sellers: "বিক্রেতা অনুযায়ী বিক্রি",
  purchase_items: "প্রোডাক্ট অনুযায়ী কেনা",
  suppliers: "সাপ্লায়ার অনুযায়ী কেনা",
  expenses: "খাত অনুযায়ী খরচ",
  cashflow: "টাকা ঢোকা-বের হওয়া",
  stock: "স্টকের হিসাব",
} as const;
export type TableReport = keyof typeof TABLE_REPORTS;
export const isTableReport = (k: string | undefined): k is TableReport => !!k && k in TABLE_REPORTS;

const S = schema.sales;
const PU = schema.purchases;
const range = (col: Parameters<typeof gte>[0], from: string, to: string) => [gte(col, from), lte(col, to)];
const sum = (rows: { cells: Cell[] }[], i: number) => rows.reduce((s, r) => s + (Number(r.cells[i]) || 0), 0);

// ভাষা অনুযায়ী শিরোনাম আর কলামের নাম
export async function reportTable(shopId: string, kind: TableReport, from: string, to: string): Promise<ReportTable> {
  const r = await reportTableRaw(shopId, kind, from, to);
  return { ...r, title: t(r.title), columns: r.columns.map((c) => ({ ...c, label: t(c.label) })) };
}

async function reportTableRaw(shopId: string, kind: TableReport, from: string, to: string): Promise<ReportTable> {
  const title = TABLE_REPORTS[kind];
  switch (kind) {
    case "items": {
      const rows = (await itemSales(shopId, from, to, 2000)).map((r) => ({
        cells: [r.name, r.qty, r.revenue, r.revenue - r.cost],
        href: r.productId ? `/products/${r.productId}` : undefined,
      }));
      return {
        title,
        columns: [{ label: "প্রোডাক্ট", type: "text" }, { label: "বিক্রি হয়েছে", type: "qty" }, { label: "টাকা", type: "money" }, { label: "লাভ", type: "money" }],
        rows,
        total: ["মোট", "", sum(rows, 2), sum(rows, 3)],
      };
    }
    case "customers": {
      const data = await db
        .select({
          partyId: S.partyId,
          name: sql<string>`coalesce(${schema.parties.name}, nullif(${S.customerName}, ''), 'নগদ বিক্রি')`,
          count: sql<number>`count(*)::int`,
          total: sql<number>`sum(${S.total} - ${S.returnedTotal})::float8`,
          due: sql<number>`sum(${S.due})::float8`,
          profit: sql<number>`sum(${S.total} - ${S.deliveryFee} - ${S.costTotal})::float8`,
        })
        .from(S)
        .leftJoin(schema.parties, eq(schema.parties.id, S.partyId))
        .where(and(eq(S.shopId, shopId), isNull(S.voidedAt), ...range(S.date, from, to)))
        .groupBy(S.partyId, sql`coalesce(${schema.parties.name}, nullif(${S.customerName}, ''), 'নগদ বিক্রি')`)
        .orderBy(desc(sql`sum(${S.total})`))
        .limit(2000);
      const rows = data.map((r) => ({ cells: [r.name, r.count, r.total, r.due, r.profit], href: r.partyId ? `/parties/${r.partyId}` : undefined }));
      return {
        title,
        columns: [{ label: "কাস্টমার", type: "text" }, { label: "বিক্রি", type: "count" }, { label: "টাকা", type: "money" }, { label: "বাকিতে", type: "money" }, { label: "লাভ (আনুমানিক)", type: "money" }],
        rows,
        total: ["মোট", sum(rows, 1), sum(rows, 2), sum(rows, 3), sum(rows, 4)],
      };
    }
    case "sellers": {
      const data = await db
        .select({
          name: sql<string>`coalesce(${schema.users.name}, '—')`,
          count: sql<number>`count(*)::int`,
          total: sql<number>`sum(${S.total} - ${S.returnedTotal})::float8`,
          cash: sql<number>`sum(${S.paid})::float8`,
          due: sql<number>`sum(${S.due})::float8`,
        })
        .from(S)
        .leftJoin(schema.users, eq(schema.users.id, S.createdBy))
        .where(and(eq(S.shopId, shopId), isNull(S.voidedAt), ...range(S.date, from, to)))
        .groupBy(schema.users.name)
        .orderBy(desc(sql`sum(${S.total})`));
      const rows = data.map((r) => ({ cells: [r.name, r.count, r.total, r.cash, r.due] }));
      return {
        title,
        columns: [{ label: "বিক্রেতা", type: "text" }, { label: "বিক্রি", type: "count" }, { label: "টাকা", type: "money" }, { label: "জমা নিয়েছে", type: "money" }, { label: "বাকিতে", type: "money" }],
        rows,
        total: ["মোট", sum(rows, 1), sum(rows, 2), sum(rows, 3), sum(rows, 4)],
      };
    }
    case "purchase_items": {
      const I = schema.purchaseItems;
      const data = await db
        .select({
          productId: I.productId,
          name: I.name,
          qty: sql<number>`sum(${I.qty})::float8`,
          total: sql<number>`sum(${I.total})::float8`,
        })
        .from(I)
        .innerJoin(PU, eq(PU.id, I.purchaseId))
        .where(and(eq(PU.shopId, shopId), isNull(PU.voidedAt), ...range(PU.date, from, to)))
        .groupBy(I.productId, I.name)
        .orderBy(desc(sql`sum(${I.total})`))
        .limit(2000);
      const rows = data.map((r) => ({
        cells: [r.name, r.qty, r.total, r.qty ? Math.round(r.total / r.qty) : 0],
        href: r.productId ? `/products/${r.productId}` : undefined,
      }));
      return {
        title,
        columns: [{ label: "প্রোডাক্ট", type: "text" }, { label: "কেনা হয়েছে", type: "qty" }, { label: "টাকা", type: "money" }, { label: "গড় দাম", type: "money" }],
        rows,
        total: ["মোট", "", sum(rows, 2), ""],
      };
    }
    case "suppliers": {
      const data = await db
        .select({
          partyId: PU.partyId,
          name: schema.parties.name,
          count: sql<number>`count(*)::int`,
          total: sql<number>`sum(${PU.total})::float8`,
          paid: sql<number>`sum(${PU.paid})::float8`,
          due: sql<number>`sum(${PU.due})::float8`,
        })
        .from(PU)
        .innerJoin(schema.parties, eq(schema.parties.id, PU.partyId))
        .where(and(eq(PU.shopId, shopId), isNull(PU.voidedAt), ...range(PU.date, from, to)))
        .groupBy(PU.partyId, schema.parties.name)
        .orderBy(desc(sql`sum(${PU.total})`));
      const rows = data.map((r) => ({ cells: [r.name, r.count, r.total, r.paid, r.due], href: `/parties/${r.partyId}` }));
      return {
        title,
        columns: [{ label: "সাপ্লায়ার", type: "text" }, { label: "কেনা", type: "count" }, { label: "টাকা", type: "money" }, { label: "দেওয়া হয়েছে", type: "money" }, { label: "বাকিতে", type: "money" }],
        rows,
        total: ["মোট", sum(rows, 1), sum(rows, 2), sum(rows, 3), sum(rows, 4)],
      };
    }
    case "expenses": {
      const E = schema.expenses;
      const data = await db
        .select({
          category: sql<string>`coalesce(${schema.expenseCategories.name}, 'খাত নেই')`,
          count: sql<number>`count(*)::int`,
          total: sql<number>`sum(${E.amount})::float8`,
        })
        .from(E)
        .leftJoin(schema.expenseCategories, eq(schema.expenseCategories.id, E.categoryId))
        .where(and(eq(E.shopId, shopId), isNull(E.voidedAt), ...range(E.date, from, to)))
        .groupBy(schema.expenseCategories.name)
        .orderBy(desc(sql`sum(${E.amount})`));
      const rows = data.map((r) => ({ cells: [r.category, r.count, r.total] }));
      return {
        title,
        columns: [{ label: "খাত", type: "text" }, { label: "কতবার", type: "count" }, { label: "টাকা", type: "money" }],
        rows,
        total: ["মোট", sum(rows, 1), sum(rows, 2)],
      };
    }
    case "cashflow": {
      const C = schema.cashEntries;
      const data = await db
        .select({
          method: C.method,
          kind: C.kind,
          in: sql<number>`coalesce(sum(${C.amount}) filter (where ${C.direction} = 'in'), 0)::float8`,
          out: sql<number>`coalesce(sum(${C.amount}) filter (where ${C.direction} = 'out'), 0)::float8`,
        })
        .from(C)
        .where(and(eq(C.shopId, shopId), ...range(C.date, from, to)))
        .groupBy(C.method, C.kind)
        .orderBy(C.method, C.kind);
      const rows = data
        .filter((r) => r.in || r.out)
        .sort((a, b) => (a.method === "cash" ? -1 : b.method === "cash" ? 1 : a.method.localeCompare(b.method)))
        .map((r) => ({ cells: [methodLabel(r.method), cashKindLabel(r.kind), r.in, r.out] }));
      return {
        title,
        columns: [{ label: "মাধ্যম", type: "text" }, { label: "কীসের জন্য", type: "text" }, { label: "ঢুকেছে", type: "money" }, { label: "বের হয়েছে", type: "money" }],
        rows,
        total: ["মোট", "", sum(rows, 2), sum(rows, 3)],
      };
    }
    case "stock": {
      const P = schema.products;
      const data = await db
        .select({ id: P.id, name: P.name, code: P.code, unit: P.unit, stock: P.stock, avgCost: P.avgCost, salePrice: P.salePrice })
        .from(P)
        .where(and(eq(P.shopId, shopId), eq(P.active, true), eq(P.isService, false)))
        .orderBy(desc(sql`greatest(${P.stock}, 0) * ${P.avgCost}`), P.name)
        .limit(5000);
      const rows = data.map((p) => ({
        cells: [p.code ? `${p.name} · ${p.code}` : p.name, p.stock, p.avgCost, Math.round(Math.max(0, p.stock) * p.avgCost), Math.round(Math.max(0, p.stock) * p.salePrice)],
        href: `/products/${p.id}`,
      }));
      return {
        title,
        columns: [{ label: "প্রোডাক্ট", type: "text" }, { label: "স্টক", type: "qty" }, { label: "গড় কেনা দাম", type: "money" }, { label: "স্টকের দাম", type: "money" }, { label: "বিক্রি দামে", type: "money" }],
        rows,
        total: ["মোট", "", "", sum(rows, 3), sum(rows, 4)],
      };
    }
  }
}
