import { t as tr } from "@/lib/i18n";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, schema, type Tx } from "@/db";
import type { OrderKind, OrderStatus } from "@/db/schema";
import { todayDhaka } from "@/lib/format";
import { nextNumber } from "@/lib/counters";
import { searchWhere } from "@/lib/search";
import { computeSale, lineTotal } from "@/lib/sale-math";
import { ActionError, onceMoreIfClash } from "./errors";
import { checkBelowCost } from "./below-cost";
import { entryDate, isDate, isUuid, postCash, postLedger } from "./ledger";
import type { Actor } from "./types";
import { logActivity } from "./activity";

const O = schema.orders;
const OI = schema.orderItems;

export type OrderInput = {
  kind: OrderKind;
  clientKey: string;
  date?: string;
  dueDate?: string | null;
  partyId?: string | null;
  customerName?: string | null;
  items: { productId: string; qty: number; price: number; discount?: number }[];
  discount?: number;
  deliveryFee?: number;
  advance?: number; // পয়সা
  advanceMethod?: string | null;
  note?: string | null;
};

// অর্ডার সেভ: স্টকে কিছু বদলায় না। অগ্রিম থাকলে টাকা আর পার্টির খাতায় লেখা হয়।
// কাস্টমারের অগ্রিম: ক্যাশ ঢোকে, খাতায় -অগ্রিম (আমরা মাল দেব)। সাপ্লায়ারকে অগ্রিম: ক্যাশ বের হয়, খাতায় +অগ্রিম।
export async function createOrder(actor: Actor, input: OrderInput) {
  const kind = input.kind;
  if (kind !== "sale" && kind !== "purchase") throw new ActionError(tr("অর্ডারের ধরন ঠিক নেই"));
  if (!isUuid(input.clientKey)) throw new ActionError(tr("ফর্মটা আবার খুলুন"));
  const items = (input.items ?? []).filter((i) => i && i.qty);
  if (!items.length) throw new ActionError(tr("অন্তত একটা প্রোডাক্ট যোগ করুন"));
  for (const i of items) {
    if (!isUuid(i.productId)) throw new ActionError(tr("প্রোডাক্ট ঠিক নেই"));
    if (!(i.qty > 0)) throw new ActionError(tr("পরিমাণ শূন্যের বেশি হতে হবে"));
    if (!(i.price >= 0)) throw new ActionError(tr("দাম ঠিক নেই"));
  }
  const date = entryDate(input.date);
  const dueDate = input.dueDate && isDate(input.dueDate) ? input.dueDate : null;
  if (dueDate && dueDate < date) throw new ActionError(tr("মাল দেওয়ার তারিখ অর্ডারের তারিখের আগে হতে পারে না"));
  const deliveryFee = kind === "sale" ? Math.max(0, Math.round(input.deliveryFee ?? 0)) : 0;
  const t = computeSale({ items, discount: input.discount, deliveryFee, payments: [] });
  if ((input.discount ?? 0) > t.subtotal + deliveryFee) throw new ActionError(tr("ছাড় বিলের চেয়ে বেশি হতে পারে না"));
  const advance = Math.max(0, Math.round(input.advance ?? 0));
  if (advance > t.total) throw new ActionError(tr("অগ্রিম অর্ডারের মোট টাকার চেয়ে বেশি হতে পারে না"));
  if (kind === "purchase" && !isUuid(input.partyId)) throw new ActionError(tr("সাপ্লায়ার বেছে নিন"));
  if (advance && !input.partyId) throw new ActionError(tr("অগ্রিম নিতে কাস্টমার বেছে নিন"));

  return onceMoreIfClash(() =>
    db.transaction(async (tx) => {
      const [dup] = await tx.select().from(O).where(and(eq(O.shopId, actor.shopId), eq(O.clientKey, input.clientKey)));
      if (dup) return { order: dup, duplicate: true };
      if (kind === "sale") await checkBelowCost(tx, actor.shopId, items);

      let partyId: string | null = null;
      if (input.partyId) {
        const [p] = await tx
          .select({ id: schema.parties.id, type: schema.parties.type })
          .from(schema.parties)
          .where(and(eq(schema.parties.id, input.partyId), eq(schema.parties.shopId, actor.shopId)));
        if (!p) throw new ActionError(kind === "sale" ? tr("কাস্টমার পাওয়া যায়নি") : tr("সাপ্লায়ার পাওয়া যায়নি"));
        partyId = p.id;
      }
      const ids = [...new Set(items.map((i) => i.productId))];
      const prods = await tx
        .select({ id: schema.products.id, name: schema.products.name, unit: schema.products.unit })
        .from(schema.products)
        .where(and(eq(schema.products.shopId, actor.shopId), inArray(schema.products.id, ids)));
      const byId = new Map(prods.map((p) => [p.id, p]));
      if (byId.size !== ids.length) throw new ActionError(tr("কিছু প্রোডাক্ট পাওয়া যায়নি, পেজটা রিফ্রেশ করুন"));

      const orderNo = await nextNumber(tx, actor.shopId, kind === "sale" ? "sales_order" : "purchase_order");
      const method = input.advanceMethod || "cash";
      const [order] = await tx
        .insert(O)
        .values({
          shopId: actor.shopId,
          kind,
          orderNo,
          date,
          dueDate,
          partyId,
          customerName: input.customerName?.trim() || null,
          subtotal: t.subtotal,
          discount: Math.max(0, Math.round(input.discount ?? 0)),
          deliveryFee,
          total: t.total,
          advance,
          advanceMethod: advance ? method : null,
          note: input.note?.trim() || null,
          clientKey: input.clientKey,
          createdBy: actor.userId,
        })
        .returning();
      await tx.insert(OI).values(
        items.map((i) => {
          const p = byId.get(i.productId)!;
          return {
            shopId: actor.shopId,
            orderId: order.id,
            productId: p.id,
            name: p.name,
            unit: p.unit,
            qty: i.qty,
            price: Math.round(i.price),
            discount: Math.max(0, Math.round(i.discount ?? 0)),
            total: lineTotal(i),
          };
        }),
      );
      if (advance && partyId) {
        const label = kind === "sale" ? `সেলস অর্ডার #${orderNo}-এর অগ্রিম` : `পারচেজ অর্ডার #${orderNo}-এর অগ্রিম`;
        await postCash(tx, actor, { date, method, direction: kind === "sale" ? "in" : "out", amount: advance, kind: "order_advance", refId: order.id, partyId, note: label });
        await postLedger(tx, actor, { partyId, date, kind: "order_advance", amount: kind === "sale" ? -advance : advance, refId: order.id, note: label });
      }
      return { order, duplicate: false };
    }),
  );
}

export async function getOrder(shopId: string, id: string) {
  const [row] = await db
    .select({ order: O, party: schema.parties, by: schema.users.name })
    .from(O)
    .leftJoin(schema.parties, eq(schema.parties.id, O.partyId))
    .leftJoin(schema.users, eq(schema.users.id, O.createdBy))
    .where(and(eq(O.id, id), eq(O.shopId, shopId)));
  if (!row) return null;
  const items = await db
    .select({ item: OI, product: schema.products })
    .from(OI)
    .leftJoin(schema.products, eq(schema.products.id, OI.productId))
    .where(and(eq(OI.shopId, shopId), eq(OI.orderId, id)))
    .orderBy(asc(OI.id));
  // এই অর্ডার থেকে হওয়া বিক্রি বা কেনা
  const links =
    row.order.kind === "sale"
      ? await db
          .select({ id: schema.sales.id, no: schema.sales.invoiceNo, date: schema.sales.date, total: schema.sales.total, voided: schema.sales.voidedAt })
          .from(schema.sales)
          .where(and(eq(schema.sales.shopId, shopId), eq(schema.sales.salesOrderId, id)))
          .orderBy(asc(schema.sales.createdAt))
      : await db
          .select({ id: schema.purchases.id, no: schema.purchases.billNo, date: schema.purchases.date, total: schema.purchases.total, voided: schema.purchases.voidedAt })
          .from(schema.purchases)
          .where(and(eq(schema.purchases.shopId, shopId), eq(schema.purchases.purchaseOrderId, id)))
          .orderBy(asc(schema.purchases.createdAt));
  return { ...row, items, links, advanceLeft: advanceLeft(row.order) };
}

export const advanceLeft = (o: { advance: number; advanceUsed: number; advanceRefunded: number }) => Math.max(0, o.advance - o.advanceUsed - o.advanceRefunded);

export async function listOrders(shopId: string, kind: OrderKind, o: { q?: string; status?: string; limit?: number; offset?: number } = {}) {
  const conds = [eq(O.shopId, shopId), eq(O.kind, kind)];
  if (o.status === "pending") conds.push(inArray(O.status, ["open", "partial"]));
  else if (o.status === "open" || o.status === "partial" || o.status === "done" || o.status === "cancelled") conds.push(eq(O.status, o.status));
  if (o.q?.trim()) {
    const n = Number(o.q.replace(/[^\d]/g, ""));
    const s = searchWhere(schema.parties.searchText, o.q);
    conds.push(n && /^\s*#?\d+\s*$/.test(o.q) ? eq(O.orderNo, n) : sql`(${s ?? sql`false`} or ${O.customerName} ilike ${`%${o.q.trim()}%`})`);
  }
  const where = and(...conds);
  const rows = await db
    .select({ order: O, party: schema.parties.name })
    .from(O)
    .leftJoin(schema.parties, eq(schema.parties.id, O.partyId))
    .where(where)
    .orderBy(desc(O.date), desc(O.orderNo))
    .limit(o.limit ?? 50)
    .offset(o.offset ?? 0);
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(O).leftJoin(schema.parties, eq(schema.parties.id, O.partyId)).where(where);
  return { rows, count };
}

// বাতিল: বাকি মাল আর দেওয়া/পাওয়া হবে না। না-কাটা অগ্রিম ফেরত দিলে টাকা আর খাতায় উল্টো এন্ট্রি;
// ফেরত না দিলে অগ্রিম পার্টির খাতায় জমা থাকে।
async function cancelOrderInner(actor: Actor, id: string, refund?: { method: string } | null) {
  return db.transaction(async (tx) => {
    const [o] = await tx.select().from(O).where(and(eq(O.id, id), eq(O.shopId, actor.shopId))).for("update");
    if (!o) throw new ActionError(tr("অর্ডার পাওয়া যায়নি"));
    if (o.status === "done" || o.status === "cancelled") throw new ActionError(tr("এই অর্ডার আর বাতিল করা যায় না"));
    const left = advanceLeft(o);
    let refunded = 0;
    if (refund && left > 0 && o.partyId) {
      const date = todayDhaka();
      const label = o.kind === "sale" ? `সেলস অর্ডার #${o.orderNo} বাতিল, অগ্রিম ফেরত` : `পারচেজ অর্ডার #${o.orderNo} বাতিল, অগ্রিম ফেরত`;
      await postCash(tx, actor, { date, method: refund.method || "cash", direction: o.kind === "sale" ? "out" : "in", amount: left, kind: "order_advance", refId: o.id, partyId: o.partyId, note: label });
      await postLedger(tx, actor, { partyId: o.partyId, date, kind: "order_advance", amount: o.kind === "sale" ? left : -left, refId: o.id, note: label });
      refunded = left;
    }
    await tx
      .update(O)
      .set({ status: "cancelled", cancelledAt: new Date(), advanceRefunded: o.advanceRefunded + refunded })
      .where(eq(O.id, o.id));
    return { refunded, keptAsCredit: left - refunded };
  });
}

// বিক্রি/কেনা সেভ বা বাতিলের পর অর্ডারের অবস্থা নতুন করে হিসাব: বাতিল না হওয়া সব বিক্রি/কেনা থেকে
export async function refreshOrder(tx: Tx, shopId: string, orderId: string) {
  const [o] = await tx.select().from(O).where(and(eq(O.id, orderId), eq(O.shopId, shopId))).for("update");
  if (!o) return;
  const items = await tx.select().from(OI).where(eq(OI.orderId, o.id)).orderBy(asc(OI.id));
  const done = new Map<string, number>();
  let used = 0;
  if (o.kind === "sale") {
    const S = schema.sales;
    const rows = await tx
      .select({ productId: schema.saleItems.productId, qty: sql<number>`sum(${schema.saleItems.qty})::float8` })
      .from(schema.saleItems)
      .innerJoin(S, eq(S.id, schema.saleItems.saleId))
      .where(and(eq(S.shopId, shopId), eq(S.salesOrderId, o.id), isNull(S.voidedAt)))
      .groupBy(schema.saleItems.productId);
    for (const r of rows) if (r.productId) done.set(r.productId, r.qty);
    const [a] = await tx.select({ v: sql<number>`coalesce(sum(${S.advanceUsed}), 0)::float8` }).from(S).where(and(eq(S.shopId, shopId), eq(S.salesOrderId, o.id), isNull(S.voidedAt)));
    used = a.v;
  } else {
    const PU = schema.purchases;
    const rows = await tx
      .select({ productId: schema.purchaseItems.productId, qty: sql<number>`sum(${schema.purchaseItems.qty})::float8` })
      .from(schema.purchaseItems)
      .innerJoin(PU, eq(PU.id, schema.purchaseItems.purchaseId))
      .where(and(eq(PU.shopId, shopId), eq(PU.purchaseOrderId, o.id), isNull(PU.voidedAt)))
      .groupBy(schema.purchaseItems.productId);
    for (const r of rows) if (r.productId) done.set(r.productId, r.qty);
    const [a] = await tx.select({ v: sql<number>`coalesce(sum(${PU.advanceUsed}), 0)::float8` }).from(PU).where(and(eq(PU.shopId, shopId), eq(PU.purchaseOrderId, o.id), isNull(PU.voidedAt)));
    used = a.v;
  }
  let any = false;
  let all = true;
  for (const it of items) {
    const avail = it.productId ? done.get(it.productId) ?? 0 : 0;
    const d = Math.min(it.qty, avail);
    if (it.productId) done.set(it.productId, Math.round((avail - d) * 1000) / 1000);
    if (d > 0) any = true;
    if (d < it.qty) all = false;
    if (d !== it.doneQty) await tx.update(OI).set({ doneQty: d }).where(eq(OI.id, it.id));
  }
  const status: OrderStatus = o.status === "cancelled" ? "cancelled" : all ? "done" : any ? "partial" : "open";
  await tx.update(O).set({ status, advanceUsed: Math.round(used) }).where(eq(O.id, o.id));
}

// বিক্রি/কেনায় অর্ডার আর অগ্রিম যাচাই (একই ট্রানজেকশনে)। ফেরত দেয় কত অগ্রিম কাটা যাবে।
export async function checkOrderForEntry(tx: Tx, actor: Actor, o: { orderId: string; kind: OrderKind; partyId: string | null; advance: number }) {
  if (!isUuid(o.orderId)) throw new ActionError(tr("অর্ডার পাওয়া যায়নি"));
  const [order] = await tx.select().from(O).where(and(eq(O.id, o.orderId), eq(O.shopId, actor.shopId), eq(O.kind, o.kind))).for("update");
  if (!order) throw new ActionError(tr("অর্ডার পাওয়া যায়নি"));
  if (order.status === "done" || order.status === "cancelled") throw new ActionError(tr("এই অর্ডার আর খোলা নেই"));
  if (o.advance > 0) {
    if (!order.partyId || order.partyId !== o.partyId) throw new ActionError(o.kind === "sale" ? tr("অগ্রিম কাটতে অর্ডারের কাস্টমারই বেছে রাখুন") : tr("অগ্রিম কাটতে অর্ডারের সাপ্লায়ারই বেছে রাখুন"));
    if (o.advance > advanceLeft(order)) throw new ActionError(tr("অর্ডারে এত অগ্রিম বাকি নেই"));
  }
  return order;
}

// খোলা অর্ডারে আটকে থাকা (সেলস) আর আসার কথা (পারচেজ) পরিমাণ, প্রোডাক্ট অনুযায়ী
export async function pendingOrderQty(shopId: string, productIds?: string[]) {
  const conds = [eq(O.shopId, shopId), inArray(O.status, ["open", "partial"])];
  if (productIds?.length) conds.push(inArray(OI.productId, productIds));
  const rows = await db
    .select({ productId: OI.productId, kind: O.kind, qty: sql<number>`sum(${OI.qty} - ${OI.doneQty})::float8` })
    .from(OI)
    .innerJoin(O, eq(O.id, OI.orderId))
    .where(and(...conds))
    .groupBy(OI.productId, O.kind);
  const map = new Map<string, { reserved: number; incoming: number }>();
  for (const r of rows) {
    if (!r.productId) continue;
    const m = map.get(r.productId) ?? { reserved: 0, incoming: 0 };
    if (r.kind === "sale") m.reserved += r.qty;
    else m.incoming += r.qty;
    map.set(r.productId, m);
  }
  return map;
}

export async function cancelOrder(actor: Actor, id: string, refund?: { method: string } | null) {
  const r = await cancelOrderInner(actor, id, refund);
  const [o] = await db.select({ no: O.orderNo, kind: O.kind }).from(O).where(and(eq(O.id, id), eq(O.shopId, actor.shopId)));
  if (o) await logActivity(actor, "order_cancel", `${o.kind === "sale" ? "সেলস" : "পারচেজ"} অর্ডার #${o.no} বাতিল${r.refunded ? `, অগ্রিম ফেরত ${(r.refunded / 100).toFixed(2)} টাকা` : ""}`, id);
  return r;
}
