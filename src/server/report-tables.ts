import { t } from "@/lib/i18n";
// টেবিল আকারের রিপোর্ট: একই হিসাব পেজে দেখানো আর Excel-এ নামানো দুই কাজেই লাগে
import { and, desc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { methodLabel } from "@/lib/business-types";
import { cashKindLabel, itemSales } from "./reports";

export type Cell = string | number;
export type ColType = "text" | "money" | "qty" | "count" | "date";
export type ReportTable = {
  title: string;
  columns: { label: string; type: ColType }[];
  rows: { cells: Cell[]; href?: string; tr?: boolean; strong?: boolean }[]; // tr: লেখাগুলো অনুবাদ হবে; strong: মোটা লেখা
  total?: Cell[]; // শেষের যোগফলের সারি
};

export const TABLE_REPORTS = {
  sales: "বিক্রির রিপোর্ট",
  purchases: "কেনার রিপোর্ট",
  sale_profit: "বিল অনুযায়ী লাভ-ক্ষতি",
  mobile_banking: "মোবাইল ব্যাংকিং রিপোর্ট",
  bank: "ব্যাংক লেনদেন রিপোর্ট",
  cash_adjust: "ক্যাশ সমন্বয় রিপোর্ট",
  balance_sheet: "ব্যালান্স শিট",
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
  return {
    ...r,
    title: t(r.title),
    columns: r.columns.map((c) => ({ ...c, label: t(c.label) })),
    total: r.total?.map((c) => (typeof c === "string" && c ? t(c) : c)),
    rows: r.rows.map((row) => (row.tr ? { ...row, cells: row.cells.map((c) => (typeof c === "string" && c ? t(c) : c)) } : row)),
  };
}

async function reportTableRaw(shopId: string, kind: TableReport, from: string, to: string): Promise<ReportTable> {
  const title = TABLE_REPORTS[kind];
  switch (kind) {
    case "sales": {
      const data = await db
        .select({
          id: S.id,
          no: S.invoiceNo,
          date: S.date,
          name: sql<string>`coalesce(${schema.parties.name}, nullif(${S.customerName}, ''), 'নগদ বিক্রি')`,
          total: S.total,
          returned: S.returnedTotal,
          paid: S.paid,
          due: S.due,
        })
        .from(S)
        .leftJoin(schema.parties, eq(schema.parties.id, S.partyId))
        .where(and(eq(S.shopId, shopId), isNull(S.voidedAt), ...range(S.date, from, to)))
        .orderBy(desc(S.date), desc(S.invoiceNo))
        .limit(5000);
      const rows = data.map((r) => ({ cells: [`#${r.no}`, r.date, r.name, r.total, r.returned, r.paid, r.due], href: `/sales/${r.id}` }));
      return {
        title,
        columns: [
          { label: "ইনভয়েস", type: "text" }, { label: "তারিখ", type: "date" }, { label: "কাস্টমার", type: "text" },
          { label: "টাকা", type: "money" }, { label: "ফেরত", type: "money" }, { label: "জমা", type: "money" }, { label: "বাকি", type: "money" },
        ],
        rows,
        total: ["মোট", "", `${rows.length}`, sum(rows, 3), sum(rows, 4), sum(rows, 5), sum(rows, 6)],
      };
    }
    case "purchases": {
      const data = await db
        .select({ id: PU.id, no: PU.billNo, date: PU.date, name: schema.parties.name, bill: PU.supplierBillNo, total: PU.total, paid: PU.paid, due: PU.due })
        .from(PU)
        .innerJoin(schema.parties, eq(schema.parties.id, PU.partyId))
        .where(and(eq(PU.shopId, shopId), isNull(PU.voidedAt), ...range(PU.date, from, to)))
        .orderBy(desc(PU.date), desc(PU.billNo))
        .limit(5000);
      const rows = data.map((r) => ({ cells: [`#${r.no}`, r.date, r.name, r.bill ?? "", r.total, r.paid, r.due], href: `/purchases/${r.id}` }));
      return {
        title,
        columns: [
          { label: "কেনা নং", type: "text" }, { label: "তারিখ", type: "date" }, { label: "সাপ্লায়ার", type: "text" }, { label: "সাপ্লায়ারের বিল", type: "text" },
          { label: "টাকা", type: "money" }, { label: "দেওয়া হয়েছে", type: "money" }, { label: "বাকি", type: "money" },
        ],
        rows,
        total: ["মোট", "", `${rows.length}`, "", sum(rows, 4), sum(rows, 5), sum(rows, 6)],
      };
    }
    case "sale_profit": {
      const R = schema.saleReturns;
      const ret = db
        .select({ saleId: R.saleId, total: sql<number>`sum(${R.total})`.as("rt"), cost: sql<number>`sum(${R.costTotal})`.as("rc") })
        .from(R)
        .where(eq(R.shopId, shopId))
        .groupBy(R.saleId)
        .as("ret");
      const data = await db
        .select({
          id: S.id,
          no: S.invoiceNo,
          date: S.date,
          name: sql<string>`coalesce(${schema.parties.name}, nullif(${S.customerName}, ''), 'নগদ বিক্রি')`,
          net: sql<number>`(${S.total} - ${S.deliveryFee} - coalesce(${ret.total}, 0))::float8`,
          cost: sql<number>`(${S.costTotal} - coalesce(${ret.cost}, 0))::float8`,
        })
        .from(S)
        .leftJoin(schema.parties, eq(schema.parties.id, S.partyId))
        .leftJoin(ret, eq(ret.saleId, S.id))
        .where(and(eq(S.shopId, shopId), isNull(S.voidedAt), ...range(S.date, from, to)))
        .orderBy(desc(S.date), desc(S.invoiceNo))
        .limit(5000);
      const rows = data.map((r) => ({
        cells: [`#${r.no}`, r.date, r.name, r.net, r.cost, r.net - r.cost, r.net ? `${Math.round(((r.net - r.cost) / r.net) * 100)}%` : "—"],
        href: `/sales/${r.id}`,
      }));
      const tn = sum(rows, 3);
      const tp = sum(rows, 5);
      return {
        title,
        columns: [
          { label: "ইনভয়েস", type: "text" }, { label: "তারিখ", type: "date" }, { label: "কাস্টমার", type: "text" },
          { label: "নিট বিক্রি", type: "money" }, { label: "কেনা দাম", type: "money" }, { label: "লাভ", type: "money" }, { label: "লাভের হার", type: "text" },
        ],
        rows,
        total: ["মোট", "", "", tn, sum(rows, 4), tp, tn ? `${Math.round((tp / tn) * 100)}%` : "—"],
      };
    }
    case "mobile_banking":
    case "bank":
    case "cash_adjust": {
      const C = schema.cashEntries;
      const cond =
        kind === "mobile_banking"
          ? sql`${C.method} in ('bkash', 'nagad', 'rocket')`
          : kind === "bank"
            ? eq(C.method, "bank")
            : eq(C.kind, "adjust");
      const data = await db
        .select({ date: C.date, method: C.method, kind: C.kind, party: schema.parties.name, partyId: C.partyId, note: C.note, dir: C.direction, amount: C.amount })
        .from(C)
        .leftJoin(schema.parties, eq(schema.parties.id, C.partyId))
        .where(and(eq(C.shopId, shopId), cond, ...range(C.date, from, to)))
        .orderBy(desc(C.date), desc(C.createdAt))
        .limit(5000);
      const rows = data.map((r) => ({
        cells: [r.date, methodLabel(r.method), cashKindLabel(r.kind), [r.party, r.note].filter(Boolean).join(" · "), r.dir === "in" ? r.amount : 0, r.dir === "out" ? r.amount : 0],
        href: r.partyId ? `/parties/${r.partyId}` : undefined,
      }));
      const tin = sum(rows, 4);
      const tout = sum(rows, 5);
      return {
        title,
        columns: [
          { label: "তারিখ", type: "date" }, { label: "মাধ্যম", type: "text" }, { label: "কীসের জন্য", type: "text" }, { label: "বিবরণ", type: "text" },
          { label: "ঢুকেছে", type: "money" }, { label: "বের হয়েছে", type: "money" },
        ],
        rows,
        total: ["মোট", "", "", "", tin, tout],
      };
    }
    case "balance_sheet": {
      const C = schema.cashEntries;
      const P = schema.products;
      const PA = schema.parties;
      const [methods, [stock], [parties]] = await Promise.all([
        db
          .select({ method: C.method, bal: sql<number>`sum(case when ${C.direction} = 'in' then ${C.amount} else -${C.amount} end)::float8` })
          .from(C)
          .where(and(eq(C.shopId, shopId), lte(C.date, to)))
          .groupBy(C.method),
        db
          .select({ v: sql<number>`coalesce(sum(greatest(${P.stock}, 0) * ${P.avgCost}), 0)::float8` })
          .from(P)
          .where(and(eq(P.shopId, shopId), eq(P.active, true), eq(P.isService, false))),
        db
          .select({
            rec: sql<number>`coalesce(sum(${PA.balance}) filter (where ${PA.balance} > 0), 0)::float8`,
            pay: sql<number>`coalesce(-sum(${PA.balance}) filter (where ${PA.balance} < 0), 0)::float8`,
          })
          .from(PA)
          .where(eq(PA.shopId, shopId)),
      ]);
      const sorted = methods.filter((m) => m.bal).sort((a, b) => (a.method === "cash" ? -1 : b.method === "cash" ? 1 : a.method.localeCompare(b.method)));
      const cashTotal = sorted.reduce((a, m) => a + m.bal, 0);
      const assets = cashTotal + Math.round(stock.v) + parties.rec;
      const row = (label: string, v: Cell, strong = false) => ({ cells: [label, v], tr: true, strong });
      const rows = [
        row("সম্পদ", "", true),
        ...sorted.map((m) => ({ cells: [methodLabel(m.method), m.bal] })),
        row("স্টকের দাম (গড় কেনা দামে)", Math.round(stock.v)),
        row("কাস্টমারের কাছে পাওনা", parties.rec),
        row("মোট সম্পদ", assets, true),
        row("দেনা", "", true),
        row("সাপ্লায়ারকে দেনা", parties.pay),
        row("মোট দেনা", parties.pay, true),
        row("মালিকের মূলধন (সম্পদ বাদ দেনা)", assets - parties.pay, true),
      ];
      return { title, columns: [{ label: "বিবরণ", type: "text" }, { label: "টাকা", type: "money" }], rows };
    }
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
