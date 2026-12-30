import { t } from "@/lib/i18n";
import { and, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { todayDhaka } from "@/lib/format";
import { nextNumber } from "@/lib/counters";
import { searchWhere } from "@/lib/search";
import { ActionError, onceMoreIfClash } from "./errors";
import { isDate, isUuid, postCash, postLedger, entryDate } from "./ledger";
import { changeStock } from "./products";
import type { Actor } from "./types";
import { logActivity } from "./activity";
import { checkOrderForEntry, refreshOrder } from "./orders";

const PU = schema.purchases;

export type PurchaseInput = {
  clientKey: string;
  date?: string;
  partyId: string;
  supplierBillNo?: string | null;
  items: { productId: string; qty: number; price: number; salePrice?: number | null }[];
  discount?: number;
  payments: { method: string; amount: number }[];
  note?: string | null;
  purchaseOrderId?: string | null; // পারচেজ অর্ডার থেকে এলে; payments-এ method "advance" দিলে অগ্রিম থেকে কাটে
};

// নতুন গড় কেনা দাম (weighted average)। মাইনাস স্টক থাকলে শূন্য ধরা হয়।
export function newAvgCost(stock: number, avg: number, qty: number, unitCost: number) {
  const s = Math.max(0, stock);
  if (s + qty <= 0) return unitCost;
  return Math.round((s * avg + qty * unitCost) / (s + qty));
}

// নতুন কেনা আর এডিট দুটোর একই যাচাই আর হিসাব
function checkPurchase(input: Omit<PurchaseInput, "clientKey">) {
  if (!isUuid(input.partyId)) throw new ActionError(t("সাপ্লায়ার বেছে নিন"));
  const items = (input.items ?? []).filter((i) => i && i.qty);
  if (!items.length) throw new ActionError(t("অন্তত একটা প্রোডাক্ট যোগ করুন"));
  for (const i of items) {
    if (!isUuid(i.productId)) throw new ActionError(t("প্রোডাক্ট ঠিক নেই"));
    if (!(i.qty > 0)) throw new ActionError(t("পরিমাণ শূন্যের বেশি হতে হবে"));
    if (!(i.price >= 0)) throw new ActionError(t("কেনা দাম ঠিক নেই"));
  }
  const subtotal = items.reduce((s, i) => s + Math.round(i.qty * i.price), 0);
  const discount = Math.max(0, Math.round(input.discount ?? 0));
  if (discount > subtotal) throw new ActionError(t("ছাড় বিলের চেয়ে বেশি হতে পারে না"));
  const total = subtotal - discount;
  const given = input.payments.reduce((s, p) => s + Math.max(0, Math.round(p.amount || 0)), 0);
  if (given > total) throw new ActionError(t("বিলের চেয়ে বেশি টাকা দেওয়া হচ্ছে"));
  const due = total - given;
  // বিলের ছাড় প্রতিটা আইটেমের কেনা দামে ভাগ করে দেওয়া, যাতে লাভের হিসাব ঠিক থাকে
  const factor = subtotal ? total / subtotal : 1;
  return { items, subtotal, discount, total, given, due, factor };
}

export async function createPurchase(actor: Actor, input: PurchaseInput) {
  if (!isUuid(input.clientKey)) throw new ActionError(t("ফর্মটা আবার খুলুন"));
  const { items, subtotal, discount, total, given, due, factor } = checkPurchase(input);
  const date = entryDate(input.date);

  return onceMoreIfClash(() => db.transaction(async (tx) => {
    const [dup] = await tx.select().from(PU).where(and(eq(PU.shopId, actor.shopId), eq(PU.clientKey, input.clientKey)));
    if (dup) return dup;
    const [party] = await tx
      .select()
      .from(schema.parties)
      .where(and(eq(schema.parties.id, input.partyId), eq(schema.parties.shopId, actor.shopId)));
    if (!party) throw new ActionError(t("সাপ্লায়ার পাওয়া যায়নি"));
    const advanceUsed = input.payments.filter((p) => p.method === "advance").reduce((a, p) => a + Math.max(0, Math.round(p.amount || 0)), 0);
    if (advanceUsed && !input.purchaseOrderId) throw new ActionError(t("অগ্রিম শুধু অর্ডার থেকে কাটা যায়"));
    const order = input.purchaseOrderId ? await checkOrderForEntry(tx, actor, { orderId: input.purchaseOrderId, kind: "purchase", partyId: party.id, advance: advanceUsed }) : null;

    const ids = [...new Set(items.map((i) => i.productId))];
    const prods = await tx
      .select()
      .from(schema.products)
      .where(and(eq(schema.products.shopId, actor.shopId), inArray(schema.products.id, ids)))
      .for("update");
    const byId = new Map(prods.map((p) => [p.id, p]));
    if (byId.size !== ids.length) throw new ActionError(t("কিছু প্রোডাক্ট পাওয়া যায়নি"));

    const billNo = await nextNumber(tx, actor.shopId, "purchase");
    const [pur] = await tx
      .insert(PU)
      .values({
        shopId: actor.shopId,
        billNo,
        supplierBillNo: input.supplierBillNo?.trim() || null,
        date,
        partyId: party.id,
        subtotal,
        discount,
        total,
        paid: given,
        due,
        purchaseOrderId: order?.id ?? null,
        advanceUsed,
        note: input.note?.trim() || null,
        clientKey: input.clientKey,
        createdBy: actor.userId,
      })
      .returning();

    await tx.insert(schema.purchaseItems).values(
      items.map((i) => ({
        shopId: actor.shopId,
        purchaseId: pur.id,
        productId: i.productId,
        name: byId.get(i.productId)!.name,
        qty: i.qty,
        price: Math.round(i.price),
        salePrice: Math.max(0, Math.round(i.salePrice ?? 0)),
        total: Math.round(i.qty * i.price),
      })),
    );

    for (const i of items) {
      const p = byId.get(i.productId)!;
      const unitCost = Math.round(i.price * factor);
      const avg = newAvgCost(p.stock, p.avgCost, i.qty, unitCost);
      await tx
        .update(schema.products)
        .set({
          avgCost: avg,
          purchasePrice: Math.round(i.price),
          ...(i.salePrice && i.salePrice > 0 ? { salePrice: Math.round(i.salePrice) } : {}),
        })
        .where(eq(schema.products.id, p.id));
      if (!p.isService) {
        await changeStock(tx, actor, { productId: p.id, qty: i.qty, kind: "purchase", refId: pur.id, unitCost });
      }
      // একই প্রোডাক্ট দুই লাইনে থাকলে পরের লাইনের হিসাবের জন্য
      byId.set(p.id, { ...p, stock: p.stock + i.qty, avgCost: avg });
    }

    for (const p of input.payments) {
      if (p.method === "advance") continue;
      const amount = Math.max(0, Math.round(p.amount || 0));
      await postCash(tx, actor, { date, method: p.method || "cash", direction: "out", amount, kind: "purchase", refId: pur.id, partyId: party.id });
    }
    if (due > 0) {
      await postLedger(tx, actor, { partyId: party.id, date, kind: "purchase", amount: -due, refId: pur.id, note: `কেনা #${billNo}` });
    }
    // সাপ্লায়ারকে দেওয়া অগ্রিম কাটা: অগ্রিমের সময় খাতায় + হয়েছিল, এখন - করে মেলানো
    if (advanceUsed) {
      await postLedger(tx, actor, { partyId: party.id, date, kind: "advance_used", amount: -advanceUsed, refId: pur.id, note: `কেনা #${billNo}-এ অগ্রিম কাটা` });
    }
    if (order) await refreshOrder(tx, actor.shopId, order.id);
    return pur;
  }));
}

// কেনা বাতিল: স্টক কমে, গড় কেনা দাম আগের মতো হয়, টাকা ফেরত আসে, সাপ্লায়ারের দেনা কমে।
// কিছুই মোছা হয় না, সব উল্টো এন্ট্রি।
export function avgCostAfterRemoving(stock: number, avg: number, qty: number, unitCost: number) {
  const left = stock - qty;
  if (left <= 0) return avg;
  return Math.max(0, Math.round((stock * avg - qty * unitCost) / left));
}

// একটা কেনার স্টকের সব এন্ট্রি মিলিয়ে প্রতিটা মালের এখনকার পরিমাণ আর মোট কেনা দাম
export function netMoves(moves: { productId: string; qty: number; unitCost: number }[]) {
  const m = new Map<string, { qty: number; cost: number }>();
  for (const x of moves) {
    const a = m.get(x.productId) ?? { qty: 0, cost: 0 };
    a.qty += x.qty;
    a.cost += x.qty * x.unitCost;
    m.set(x.productId, a);
  }
  return m;
}

// কোন কেনা এডিট করা যায় (বাতিল বা পারচেজ অর্ডারের অগ্রিম কাটা হলে নয়)
export function canEditPurchase(p: { voidedAt: Date | null; purchaseOrderId: string | null; advanceUsed: number }) {
  return !p.voidedAt && !p.purchaseOrderId && p.advanceUsed === 0;
}

export type PurchaseEditInput = Omit<PurchaseInput, "clientKey" | "purchaseOrderId">;

// কেনা এডিট (মালিক): একই কেনার নম্বর থাকে। প্রতিটা মালের আগের পরিমাণ আর কেনা দাম উল্টো এন্ট্রি দিয়ে ফেরত
// (গড় কেনা দাম বাতিলের মতো করে আগের অবস্থায়), তারপর নতুন লাইন নতুন কেনার মতো বসে; টাকা আর সাপ্লায়ারের দেনাও।
// যে মালের পরিমাণ আর কেনা দাম বদলায়নি তার স্টক আর গড় দামে হাত পড়ে না। আগে হওয়া বিক্রির লাভ বদলায় না।
export async function editPurchase(actor: Actor, purchaseId: string, input: PurchaseEditInput) {
  if (input.payments?.some((p) => p.method === "advance")) throw new ActionError(t("অগ্রিম শুধু অর্ডার থেকে কাটা যায়"));
  const { items, subtotal, discount, total, given, due, factor } = checkPurchase(input);

  const res = await db.transaction(async (tx) => {
    const [pur] = await tx.select().from(PU).where(and(eq(PU.id, purchaseId), eq(PU.shopId, actor.shopId))).for("update");
    if (!pur) throw new ActionError(t("কেনা পাওয়া যায়নি"));
    if (pur.voidedAt) throw new ActionError(t("বাতিল করা কেনা এডিট করা যায় না"));
    if (pur.purchaseOrderId || pur.advanceUsed > 0) throw new ActionError(t("অর্ডার থেকে আসা কেনা এডিট করা যায় না। বাতিল করে নতুন করে লিখুন।"));
    const date = input.date ? entryDate(input.date) : pur.date;
    const note = `কেনা #${pur.billNo} এডিট`;
    const [party] = await tx
      .select()
      .from(schema.parties)
      .where(and(eq(schema.parties.id, input.partyId), eq(schema.parties.shopId, actor.shopId)));
    if (!party) throw new ActionError(t("সাপ্লায়ার পাওয়া যায়নি"));

    // ১. আগের আর নতুন, প্রতিটা মালের পরিমাণ ও মোট কেনা দাম
    const moves = await tx
      .select()
      .from(schema.stockMoves)
      .where(and(eq(schema.stockMoves.shopId, actor.shopId), eq(schema.stockMoves.refId, pur.id), eq(schema.stockMoves.kind, "purchase")));
    const oldNet = netMoves(moves);
    const newNet = netMoves(items.map((i) => ({ productId: i.productId, qty: i.qty, unitCost: Math.round(i.price * factor) })));
    const ids = [...new Set([...oldNet.keys(), ...newNet.keys()])];
    const prods = await tx
      .select()
      .from(schema.products)
      .where(and(eq(schema.products.shopId, actor.shopId), inArray(schema.products.id, ids)))
      .for("update");
    const byId = new Map(prods.map((p) => [p.id, p]));
    if (items.some((i) => !byId.has(i.productId))) throw new ActionError(t("কিছু প্রোডাক্ট পাওয়া যায়নি"));

    // ২. স্টক আর গড় কেনা দাম: আগেরটা সরিয়ে নতুনটা যোগ
    for (const id of ids) {
      const p0 = byId.get(id);
      if (!p0) continue;
      const o = oldNet.get(id) ?? { qty: 0, cost: 0 };
      const n = newNet.get(id) ?? { qty: 0, cost: 0 };
      let p = p0;
      if (p.isService) {
        if (n.qty > 0) await tx.update(schema.products).set({ avgCost: Math.round(n.cost / n.qty) }).where(eq(schema.products.id, p.id));
        continue;
      }
      if (o.qty === n.qty && o.cost === n.cost) continue;
      if (o.qty > 0) {
        const unit = Math.round(o.cost / o.qty);
        const avg = avgCostAfterRemoving(p.stock, p.avgCost, o.qty, unit);
        await changeStock(tx, actor, { productId: p.id, qty: -o.qty, kind: "purchase", refId: pur.id, unitCost: unit, note });
        p = { ...p, stock: p.stock - o.qty, avgCost: avg };
      }
      if (n.qty > 0) {
        const unit = Math.round(n.cost / n.qty);
        const avg = newAvgCost(p.stock, p.avgCost, n.qty, unit);
        await changeStock(tx, actor, { productId: p.id, qty: n.qty, kind: "purchase", refId: pur.id, unitCost: unit, note });
        p = { ...p, stock: p.stock + n.qty, avgCost: avg };
      }
      await tx.update(schema.products).set({ avgCost: p.avgCost }).where(eq(schema.products.id, p.id));
    }
    // শেষ লাইনের কেনা দাম আর দেওয়া বিক্রি দাম প্রোডাক্টে, নতুন কেনার মতো
    for (const i of items) {
      await tx
        .update(schema.products)
        .set({ purchasePrice: Math.round(i.price), ...(i.salePrice && i.salePrice > 0 ? { salePrice: Math.round(i.salePrice) } : {}) })
        .where(eq(schema.products.id, i.productId));
    }

    // ৩. আগে দেওয়া টাকা (আগের এডিটের উল্টো এন্ট্রি মিলিয়ে) মাধ্যম অনুযায়ী ফেরত, তারপর নতুন টাকা
    const cash = await tx
      .select()
      .from(schema.cashEntries)
      .where(and(eq(schema.cashEntries.shopId, actor.shopId), eq(schema.cashEntries.refId, pur.id), eq(schema.cashEntries.kind, "purchase")));
    const net = new Map<string, number>();
    for (const c of cash) net.set(c.method, (net.get(c.method) ?? 0) + (c.direction === "out" ? c.amount : -c.amount));
    for (const [method, amount] of net) {
      if (amount === 0) continue;
      await postCash(tx, actor, { date: pur.date, method, direction: amount > 0 ? "in" : "out", amount: Math.abs(amount), kind: "purchase", refId: pur.id, partyId: pur.partyId, note });
    }
    for (const p of input.payments) {
      const amount = Math.max(0, Math.round(p.amount || 0));
      if (amount > 0) await postCash(tx, actor, { date, method: p.method || "cash", direction: "out", amount, kind: "purchase", refId: pur.id, partyId: party.id, note });
    }

    // ৪. সাপ্লায়ারের দেনা: আগেরটা ফেরত, নতুনটা বসে (সাপ্লায়ার বদলালেও ঠিক থাকে)
    if (pur.due > 0) await postLedger(tx, actor, { partyId: pur.partyId, date: pur.date, kind: "purchase", amount: pur.due, refId: pur.id, note });
    if (due > 0) await postLedger(tx, actor, { partyId: party.id, date, kind: "purchase", amount: -due, refId: pur.id, note: `কেনা #${pur.billNo} (এডিট)` });

    // ৫. কেনার লাইন আর সারাংশ
    await tx.delete(schema.purchaseItems).where(and(eq(schema.purchaseItems.shopId, actor.shopId), eq(schema.purchaseItems.purchaseId, pur.id)));
    await tx.insert(schema.purchaseItems).values(
      items.map((i) => ({
        shopId: actor.shopId,
        purchaseId: pur.id,
        productId: i.productId,
        name: byId.get(i.productId)!.name,
        qty: i.qty,
        price: Math.round(i.price),
        salePrice: Math.max(0, Math.round(i.salePrice ?? 0)),
        total: Math.round(i.qty * i.price),
      })),
    );
    const [updated] = await tx
      .update(PU)
      .set({ date, partyId: party.id, supplierBillNo: input.supplierBillNo?.trim() || null, subtotal, discount, total, paid: given, due, note: input.note?.trim() || null })
      .where(and(eq(PU.id, pur.id), eq(PU.shopId, actor.shopId)))
      .returning();
    return { pur: updated, oldTotal: pur.total };
  });
  await logActivity(actor, "purchase_edit", `কেনা #${res.pur.billNo} এডিট: আগে ${(res.oldTotal / 100).toFixed(2)}, এখন ${(res.pur.total / 100).toFixed(2)} টাকা`, res.pur.id);
  return res.pur;
}

async function voidPurchaseInner(actor: Actor, purchaseId: string) {
  return db.transaction(async (tx) => {
    const [pur] = await tx
      .select()
      .from(PU)
      .where(and(eq(PU.id, purchaseId), eq(PU.shopId, actor.shopId)))
      .for("update");
    if (!pur) throw new ActionError(t("কেনা পাওয়া যায়নি"));
    if (pur.voidedAt) throw new ActionError(t("এই কেনা আগেই বাতিল করা হয়েছে"));
    const date = todayDhaka();
    const note = `কেনা #${pur.billNo} বাতিল`;
    const moves = await tx
      .select()
      .from(schema.stockMoves)
      .where(and(eq(schema.stockMoves.shopId, actor.shopId), eq(schema.stockMoves.refId, pur.id), eq(schema.stockMoves.kind, "purchase")));
    const ids = [...new Set(moves.map((m) => m.productId))];
    const prods = ids.length
      ? await tx
          .select()
          .from(schema.products)
          .where(and(eq(schema.products.shopId, actor.shopId), inArray(schema.products.id, ids)))
          .for("update")
      : [];
    const byId = new Map(prods.map((p) => [p.id, p]));
    // এডিট হয়ে থাকলে আগের লাইন আর তার উল্টো এন্ট্রি মিলিয়ে এখন যা আছে শুধু সেটা ফেরত
    for (const [id, n] of netMoves(moves)) {
      const p = byId.get(id);
      if (!p || n.qty <= 0) continue;
      const unit = Math.round(n.cost / n.qty);
      const avg = avgCostAfterRemoving(p.stock, p.avgCost, n.qty, unit);
      await tx.update(schema.products).set({ avgCost: avg }).where(eq(schema.products.id, p.id));
      await changeStock(tx, actor, { productId: p.id, qty: -n.qty, kind: "purchase", refId: pur.id, unitCost: unit, note });
      byId.set(p.id, { ...p, stock: p.stock - n.qty, avgCost: avg });
    }
    const cash = await tx
      .select()
      .from(schema.cashEntries)
      .where(and(eq(schema.cashEntries.shopId, actor.shopId), eq(schema.cashEntries.refId, pur.id), eq(schema.cashEntries.kind, "purchase")));
    for (const c of cash) {
      await postCash(tx, actor, { date, method: c.method, direction: c.direction === "in" ? "out" : "in", amount: c.amount, kind: "purchase", refId: pur.id, partyId: c.partyId, note });
    }
    if (pur.due > 0) {
      await postLedger(tx, actor, { partyId: pur.partyId, date, kind: "purchase", amount: pur.due, refId: pur.id, note });
    }
    if (pur.advanceUsed > 0) {
      await postLedger(tx, actor, { partyId: pur.partyId, date, kind: "advance_used", amount: pur.advanceUsed, refId: pur.id, note: `${note}, অগ্রিম আবার জমায়` });
    }
    await tx.update(PU).set({ voidedAt: new Date(), voidedBy: actor.userId }).where(eq(PU.id, pur.id));
    if (pur.purchaseOrderId) await refreshOrder(tx, actor.shopId, pur.purchaseOrderId);
  });
}

export async function listPurchases(shopId: string, o: { from?: string; to?: string; q?: string; limit?: number; offset?: number } = {}) {
  const conds = [eq(PU.shopId, shopId)];
  if (o.from) conds.push(gte(PU.date, o.from));
  if (o.to) conds.push(lte(PU.date, o.to));
  const s = o.q ? searchWhere(schema.parties.searchText, o.q) : undefined;
  if (s) conds.push(s);
  const where = and(...conds);
  const rows = await db
    .select({ pur: PU, party: schema.parties.name })
    .from(PU)
    .innerJoin(schema.parties, eq(schema.parties.id, PU.partyId))
    .where(where)
    .orderBy(desc(PU.date), desc(PU.billNo))
    .limit(o.limit ?? 50)
    .offset(o.offset ?? 0);
  const [agg] = await db
    .select({
      count: sql<number>`count(*)::int`,
      total: sql<number>`coalesce(sum(${PU.total}) filter (where ${PU.voidedAt} is null), 0)::float8`,
      due: sql<number>`coalesce(sum(${PU.due}) filter (where ${PU.voidedAt} is null), 0)::float8`,
    })
    .from(PU)
    .innerJoin(schema.parties, eq(schema.parties.id, PU.partyId))
    .where(where);
  return { rows, ...agg };
}

export async function findPurchaseByKey(shopId: string, clientKey: string) {
  if (!isUuid(clientKey)) return null;
  const [p] = await db.select({ id: PU.id, billNo: PU.billNo }).from(PU).where(and(eq(PU.shopId, shopId), eq(PU.clientKey, clientKey)));
  return p ?? null;
}

export async function getPurchase(shopId: string, id: string) {
  const [row] = await db
    .select({ pur: PU, party: schema.parties, by: schema.users.name })
    .from(PU)
    .innerJoin(schema.parties, eq(schema.parties.id, PU.partyId))
    .leftJoin(schema.users, eq(schema.users.id, PU.createdBy))
    .where(and(eq(PU.id, id), eq(PU.shopId, shopId)));
  if (!row) return null;
  const items = await db.select().from(schema.purchaseItems).where(eq(schema.purchaseItems.purchaseId, id));
  const payments = await db
    .select()
    .from(schema.cashEntries)
    .where(and(eq(schema.cashEntries.shopId, shopId), eq(schema.cashEntries.refId, id), eq(schema.cashEntries.kind, "purchase")));
  return { ...row, items, payments: netOut(payments) };
}

// এডিটের পর একই কেনার টাকা দেওয়া আর উল্টো এন্ট্রি মিলিয়ে মাধ্যম অনুযায়ী আসল দেওয়া
function netOut<T extends { method: string; direction: string; amount: number }>(rows: T[]): T[] {
  const net = new Map<string, number>();
  for (const r of rows) net.set(r.method, (net.get(r.method) ?? 0) + (r.direction === "out" ? r.amount : -r.amount));
  const out: T[] = [];
  for (const [method, amount] of net) {
    const first = rows.find((r) => r.method === method)!;
    if (amount > 0) out.push({ ...first, direction: "out", amount });
  }
  return out;
}

// বাতিলের পর কার্যকলাপের লগে লেখা
export async function voidPurchase(actor: Actor, purchaseId: string) {
  await voidPurchaseInner(actor, purchaseId);
  const [p] = await db.select({ no: PU.billNo, total: PU.total }).from(PU).where(and(eq(PU.id, purchaseId), eq(PU.shopId, actor.shopId)));
  if (p) await logActivity(actor, "purchase_void", `কেনা #${p.no} বাতিল (${(p.total / 100).toFixed(2)} টাকা)`, purchaseId);
}
