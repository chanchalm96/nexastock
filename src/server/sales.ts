import { hasBangla } from "@/lib/bn-match";
import { fuzzyProductSearch } from "./product-match";
import { t as tr } from "@/lib/i18n";
import { and, desc, eq, inArray, isNull, sql, gte, lte } from "drizzle-orm";
import { db, schema, type Tx } from "@/db";
import { todayDhaka } from "@/lib/format";
import { nextNumber } from "@/lib/counters";
import { searchWhere } from "@/lib/search";
import { ActionError, onceMoreIfClash } from "./errors";
import { isDate, isUuid, postCash, postLedger, entryDate } from "./ledger";
import { changeStock } from "./products";
import { markConverted } from "./quotations";
import { checkOrderForEntry, refreshOrder } from "./orders";
import type { Actor } from "./types";
import { computeSale, lineTotal } from "@/lib/sale-math";

const S = schema.sales;

export type SaleInput = {
  clientKey: string;
  date?: string;
  partyId?: string | null;
  customerName?: string | null;
  items: { productId: string; qty: number; price: number; discount?: number }[];
  discount?: number; // পুরো বিলে ছাড় (পয়সা)
  deliveryFee?: number;
  payments: { method: string; amount: number }[];
  note?: string | null;
  quotationId?: string | null; // কোটেশন থেকে এলে
  salesOrderId?: string | null; // সেলস অর্ডার থেকে এলে; payments-এ method "advance" দিলে অগ্রিম থেকে কাটে
};

export { computeSale, lineTotal, type SaleTotals } from "@/lib/sale-math";

// কোন পেমেন্ট থেকে আগে ফেরত দেওয়া হবে: নগদ, তারপর অন্য মাধ্যম, অগ্রিম শেষে
const rank = (m: string) => (m === "cash" ? 0 : m === "advance" ? 2 : 1);

export async function createSale(actor: Actor, input: SaleInput) {
  if (!isUuid(input.clientKey)) throw new ActionError(tr("ফর্মটা আবার খুলুন"));
  const items = (input.items ?? []).filter((i) => i && i.qty);
  if (!items.length) throw new ActionError(tr("অন্তত একটা প্রোডাক্ট যোগ করুন"));
  for (const i of items) {
    if (!isUuid(i.productId)) throw new ActionError(tr("প্রোডাক্ট ঠিক নেই"));
    if (!(i.qty > 0)) throw new ActionError(tr("পরিমাণ শূন্যের বেশি হতে হবে"));
    if (!(i.price >= 0)) throw new ActionError(tr("দাম ঠিক নেই"));
  }
  const date = entryDate(input.date);
  const t = computeSale(input);
  if ((input.discount ?? 0) > t.subtotal + (input.deliveryFee ?? 0)) throw new ActionError(tr("ছাড় বিলের চেয়ে বেশি হতে পারে না"));

  return onceMoreIfClash(() => db.transaction(async (tx) => {
    // একই ফর্ম দুইবার পাঠালে আগেরটাই ফেরত দাও
    const [dup] = await tx.select().from(S).where(and(eq(S.shopId, actor.shopId), eq(S.clientKey, input.clientKey)));
    if (dup) return { sale: dup, change: t.change, duplicate: true };

    let partyId: string | null = null;
    if (input.partyId) {
      const [p] = await tx
        .select()
        .from(schema.parties)
        .where(and(eq(schema.parties.id, input.partyId), eq(schema.parties.shopId, actor.shopId)));
      if (!p) throw new ActionError(tr("কাস্টমার পাওয়া যায়নি"));
      partyId = p.id;
    }
    if (t.due > 0 && !partyId) throw new ActionError(tr("বাকিতে বিক্রি করতে কাস্টমার বেছে নিন"));
    const advAsked = input.payments.filter((p) => p.method === "advance").reduce((a, p) => a + Math.max(0, Math.round(p.amount || 0)), 0);
    if (advAsked && !input.salesOrderId) throw new ActionError(tr("অগ্রিম শুধু অর্ডার থেকে কাটা যায়"));
    const order = input.salesOrderId ? await checkOrderForEntry(tx, actor, { orderId: input.salesOrderId, kind: "sale", partyId, advance: advAsked }) : null;

    const ids = [...new Set(items.map((i) => i.productId))];
    const prods = await tx
      .select()
      .from(schema.products)
      .where(and(eq(schema.products.shopId, actor.shopId), inArray(schema.products.id, ids)))
      .for("update");
    const byId = new Map(prods.map((p) => [p.id, p]));
    if (byId.size !== ids.length) throw new ActionError(tr("কিছু প্রোডাক্ট পাওয়া যায়নি, পেজটা রিফ্রেশ করুন"));

    const costTotal = items.reduce((s, i) => s + Math.round(i.qty * byId.get(i.productId)!.avgCost), 0);
    // বেশি টাকা দিলে আগে নগদ থেকে ফেরত, অগ্রিম থেকে শেষে
    let excess = t.change;
    const pays = input.payments
      .map((p) => ({ method: p.method || "cash", amount: Math.max(0, Math.round(p.amount || 0)) }))
      .filter((p) => p.amount > 0)
      .sort((a, b) => rank(a.method) - rank(b.method))
      .map((p) => {
        const cut = Math.min(excess, p.amount);
        excess -= cut;
        return { ...p, amount: p.amount - cut };
      });
    const advanceUsed = pays.filter((p) => p.method === "advance").reduce((a, p) => a + p.amount, 0);
    const invoiceNo = await nextNumber(tx, actor.shopId, "invoice");
    const [sale] = await tx
      .insert(S)
      .values({
        shopId: actor.shopId,
        invoiceNo,
        date,
        partyId,
        customerName: input.customerName?.trim() || null,
        subtotal: t.subtotal,
        discount: Math.max(0, Math.round(input.discount ?? 0)),
        deliveryFee: Math.max(0, Math.round(input.deliveryFee ?? 0)),
        total: t.total,
        paid: t.paid,
        due: t.due,
        costTotal,
        salesOrderId: order?.id ?? null,
        advanceUsed,
        note: input.note?.trim() || null,
        clientKey: input.clientKey,
        createdBy: actor.userId,
      })
      .returning();

    await tx.insert(schema.saleItems).values(
      items.map((i) => {
        const p = byId.get(i.productId)!;
        return {
          shopId: actor.shopId,
          saleId: sale.id,
          productId: p.id,
          name: p.name,
          unit: p.unit,
          qty: i.qty,
          price: Math.round(i.price),
          discount: Math.max(0, Math.round(i.discount ?? 0)),
          total: lineTotal(i),
          unitCost: p.avgCost,
        };
      }),
    );

    for (const i of items) {
      const p = byId.get(i.productId)!;
      if (p.isService) continue;
      await changeStock(tx, actor, { productId: p.id, qty: -i.qty, kind: "sale", refId: sale.id, unitCost: p.avgCost });
    }

    for (const p of pays) {
      if (p.method === "advance") continue;
      await postCash(tx, actor, { date, method: p.method, direction: "in", amount: p.amount, kind: "sale", refId: sale.id, partyId });
    }
    // অর্ডারের অগ্রিম কাটা: অগ্রিম নেওয়ার সময় খাতায় - হয়েছিল, এখন + করে মেলানো
    if (advanceUsed && partyId) {
      await postLedger(tx, actor, { partyId, date, kind: "advance_used", amount: advanceUsed, refId: sale.id, note: `বিক্রি #${invoiceNo}-এ অগ্রিম কাটা` });
    }

    if (partyId && t.due > 0) {
      await postLedger(tx, actor, { partyId, date, kind: "sale", amount: t.due, refId: sale.id, note: `বিক্রি #${invoiceNo}` });
    }
    if (input.quotationId) await markConverted(tx, actor.shopId, input.quotationId, sale.id);
    if (order) await refreshOrder(tx, actor.shopId, order.id);
    return { sale, change: t.change, duplicate: false };
  }));
}

// বিক্রি বাতিল: স্টক, টাকা আর বাকি উল্টো এন্ট্রি দিয়ে ফেরত
export async function voidSale(actor: Actor, saleId: string) {
  return db.transaction(async (tx) => {
    const [sale] = await tx
      .select()
      .from(S)
      .where(and(eq(S.id, saleId), eq(S.shopId, actor.shopId)))
      .for("update");
    if (!sale) throw new ActionError(tr("বিক্রি পাওয়া যায়নি"));
    if (sale.voidedAt) throw new ActionError(tr("এই বিক্রি আগেই বাতিল করা হয়েছে"));
    if (sale.returnedTotal > 0) throw new ActionError(tr("এই বিক্রির কিছু মাল ফেরত হয়েছে, তাই বাতিল করা যাবে না"));
    const date = todayDhaka();
    const items = await tx.select().from(schema.saleItems).where(eq(schema.saleItems.saleId, sale.id));
    const prodIds = items.map((i) => i.productId).filter(Boolean) as string[];
    const services = new Set(
      prodIds.length
        ? (await tx.select({ id: schema.products.id }).from(schema.products).where(and(inArray(schema.products.id, prodIds), eq(schema.products.isService, true)))).map((p) => p.id)
        : [],
    );
    for (const i of items) {
      if (!i.productId || services.has(i.productId)) continue;
      await changeStock(tx, actor, { productId: i.productId, qty: i.qty, kind: "sale", refId: sale.id, unitCost: i.unitCost, note: `বিক্রি #${sale.invoiceNo} বাতিল` });
    }
    const cash = await tx
      .select()
      .from(schema.cashEntries)
      .where(and(eq(schema.cashEntries.shopId, actor.shopId), eq(schema.cashEntries.refId, sale.id), eq(schema.cashEntries.kind, "sale")));
    for (const c of cash) {
      await postCash(tx, actor, { date, method: c.method, direction: c.direction === "in" ? "out" : "in", amount: c.amount, kind: "sale", refId: sale.id, partyId: c.partyId, note: `বিক্রি #${sale.invoiceNo} বাতিল` });
    }
    if (sale.partyId && sale.due > 0) {
      await postLedger(tx, actor, { partyId: sale.partyId, date, kind: "sale", amount: -sale.due, refId: sale.id, note: `বিক্রি #${sale.invoiceNo} বাতিল` });
    }
    // অগ্রিম থেকে কাটা থাকলে সেটা আবার কাস্টমারের জমায় ফেরে
    if (sale.partyId && sale.advanceUsed > 0) {
      await postLedger(tx, actor, { partyId: sale.partyId, date, kind: "advance_used", amount: -sale.advanceUsed, refId: sale.id, note: `বিক্রি #${sale.invoiceNo} বাতিল, অগ্রিম ফেরত জমায়` });
    }
    await tx.update(S).set({ voidedAt: new Date(), voidedBy: actor.userId }).where(eq(S.id, sale.id));
    if (sale.salesOrderId) await refreshOrder(tx, actor.shopId, sale.salesOrderId);
  });
}

export async function getSale(shopId: string, id: string) {
  const [row] = await db
    .select({ sale: S, party: schema.parties, seller: schema.users.name })
    .from(S)
    .leftJoin(schema.parties, eq(schema.parties.id, S.partyId))
    .leftJoin(schema.users, eq(schema.users.id, S.createdBy))
    .where(and(eq(S.id, id), eq(S.shopId, shopId)));
  if (!row) return null;
  const items = await db.select().from(schema.saleItems).where(eq(schema.saleItems.saleId, id));
  const payments = await db
    .select()
    .from(schema.cashEntries)
    .where(and(eq(schema.cashEntries.shopId, shopId), eq(schema.cashEntries.refId, id), eq(schema.cashEntries.kind, "sale")));
  return { ...row, items, payments };
}

export async function getSaleByInvoice(shopId: string, invoiceNo: number) {
  const [s] = await db.select({ id: S.id }).from(S).where(and(eq(S.shopId, shopId), eq(S.invoiceNo, invoiceNo)));
  return s ? getSale(shopId, s.id) : null;
}

export async function listSales(
  shopId: string,
  o: { from?: string; to?: string; q?: string; partyId?: string; sellerId?: string; status?: "due" | "paid"; limit?: number; offset?: number } = {},
) {
  const conds = [eq(S.shopId, shopId)];
  if (o.sellerId && isUuid(o.sellerId)) conds.push(eq(S.createdBy, o.sellerId));
  if (o.from) conds.push(gte(S.date, o.from));
  if (o.to) conds.push(lte(S.date, o.to));
  if (o.partyId) conds.push(eq(S.partyId, o.partyId));
  if (o.status === "due") conds.push(sql`${S.due} > 0`, isNull(S.voidedAt));
  if (o.status === "paid") conds.push(sql`${S.due} = 0`);
  if (o.q?.trim()) {
    const n = Number(o.q.replace(/[^\d]/g, ""));
    const s = searchWhere(schema.parties.searchText, o.q);
    conds.push(
      n && /^\s*#?\d+\s*$/.test(o.q) ? eq(S.invoiceNo, n) : sql`(${s ?? sql`false`} or ${S.customerName} ilike ${`%${o.q.trim()}%`})`,
    );
  }
  const where = and(...conds);
  const rows = await db
    .select({ sale: S, party: schema.parties.name, seller: schema.users.name })
    .from(S)
    .leftJoin(schema.parties, eq(schema.parties.id, S.partyId))
    .leftJoin(schema.users, eq(schema.users.id, S.createdBy))
    .where(where)
    .orderBy(desc(S.date), desc(S.invoiceNo))
    .limit(o.limit ?? 50)
    .offset(o.offset ?? 0);
  const [agg] = await db
    .select({
      count: sql<number>`count(*)::int`,
      total: sql<number>`coalesce(sum(${S.total} - ${S.returnedTotal}) filter (where ${S.voidedAt} is null), 0)::float8`,
      due: sql<number>`coalesce(sum(${S.due}) filter (where ${S.voidedAt} is null), 0)::float8`,
    })
    .from(S)
    .leftJoin(schema.parties, eq(schema.parties.id, S.partyId))
    .where(where);
  return { rows, ...agg };
}

// বিক্রির স্ক্রিনের প্রোডাক্ট সার্চ: ছোট আর দ্রুত উত্তর
export async function quickProductSearch(shopId: string, q: string, limit = 12) {
  const rows = await plainProductSearch(shopId, q, limit);
  // বাংলায় লেখা হলে ইংরেজি নামের প্রোডাক্টও কাছাকাছি মিলিয়ে
  if (rows.length < limit && hasBangla(q)) {
    const have = new Set(rows.map((r) => r.id));
    for (const r of await fuzzyProductSearch(shopId, q, limit)) if (!have.has(r.id) && rows.length < limit) rows.push(r as (typeof rows)[number]);
  }
  return rows;
}

async function plainProductSearch(shopId: string, q: string, limit: number) {
  const P = schema.products;
  const s = searchWhere(P.searchText, q);
  if (!s) return [];
  const t = q.trim();
  return db
    .select({
      id: P.id,
      name: P.name,
      code: P.code,
      unit: P.unit,
      salePrice: P.salePrice,
      wholesalePrice: P.wholesalePrice,
      mrp: P.mrp,
      discount: P.discount,
      discountPct: P.discountPct,
      purchasePrice: P.avgCost,
      stock: P.stock,
      isService: P.isService,
      attributes: P.attributes,
    })
    .from(P)
    .where(and(eq(P.shopId, shopId), eq(P.active, true), s))
    // আগে হুবহু কোড, তারপর নামের শুরু মেলা; একই রকম মিললে যেটার স্টক আছে, বেশি স্টক আগে
    .orderBy(
      desc(sql`(${P.code} ilike ${t} )`),
      desc(sql`(${P.name} ilike ${`${t}%`})`),
      desc(sql`(${P.isService} or ${P.stock} > 0)`),
      desc(sql`case when ${P.isService} then 0 else ${P.stock} end`),
      P.name,
    )
    .limit(limit);
}

export type { Tx };
