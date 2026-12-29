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

export async function createPurchase(actor: Actor, input: PurchaseInput) {
  if (!isUuid(input.clientKey)) throw new ActionError(t("ফর্মটা আবার খুলুন"));
  if (!isUuid(input.partyId)) throw new ActionError(t("সাপ্লায়ার বেছে নিন"));
  const items = (input.items ?? []).filter((i) => i && i.qty);
  if (!items.length) throw new ActionError(t("অন্তত একটা প্রোডাক্ট যোগ করুন"));
  for (const i of items) {
    if (!isUuid(i.productId)) throw new ActionError(t("প্রোডাক্ট ঠিক নেই"));
    if (!(i.qty > 0)) throw new ActionError(t("পরিমাণ শূন্যের বেশি হতে হবে"));
    if (!(i.price >= 0)) throw new ActionError(t("কেনা দাম ঠিক নেই"));
  }
  const date = entryDate(input.date);
  const subtotal = items.reduce((s, i) => s + Math.round(i.qty * i.price), 0);
  const discount = Math.max(0, Math.round(input.discount ?? 0));
  if (discount > subtotal) throw new ActionError(t("ছাড় বিলের চেয়ে বেশি হতে পারে না"));
  const total = subtotal - discount;
  const given = input.payments.reduce((s, p) => s + Math.max(0, Math.round(p.amount || 0)), 0);
  if (given > total) throw new ActionError(t("বিলের চেয়ে বেশি টাকা দেওয়া হচ্ছে"));
  const due = total - given;
  // বিলের ছাড় প্রতিটা আইটেমের কেনা দামে ভাগ করে দেওয়া, যাতে লাভের হিসাব ঠিক থাকে
  const factor = subtotal ? total / subtotal : 1;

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
    for (const m of moves.filter((m) => m.qty > 0)) {
      const p = byId.get(m.productId);
      if (!p) continue;
      const avg = avgCostAfterRemoving(p.stock, p.avgCost, m.qty, m.unitCost);
      await tx.update(schema.products).set({ avgCost: avg }).where(eq(schema.products.id, p.id));
      await changeStock(tx, actor, { productId: p.id, qty: -m.qty, kind: "purchase", refId: pur.id, unitCost: m.unitCost, note });
      byId.set(p.id, { ...p, stock: p.stock - m.qty, avgCost: avg });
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

export async function getPurchase(shopId: string, id: string) {
  const [row] = await db
    .select({ pur: PU, party: schema.parties })
    .from(PU)
    .innerJoin(schema.parties, eq(schema.parties.id, PU.partyId))
    .where(and(eq(PU.id, id), eq(PU.shopId, shopId)));
  if (!row) return null;
  const items = await db.select().from(schema.purchaseItems).where(eq(schema.purchaseItems.purchaseId, id));
  const payments = await db
    .select()
    .from(schema.cashEntries)
    .where(and(eq(schema.cashEntries.shopId, shopId), eq(schema.cashEntries.refId, id), eq(schema.cashEntries.kind, "purchase")));
  return { ...row, items, payments };
}

// বাতিলের পর কার্যকলাপের লগে লেখা
export async function voidPurchase(actor: Actor, purchaseId: string) {
  await voidPurchaseInner(actor, purchaseId);
  const [p] = await db.select({ no: PU.billNo, total: PU.total }).from(PU).where(and(eq(PU.id, purchaseId), eq(PU.shopId, actor.shopId)));
  if (p) await logActivity(actor, "purchase_void", `কেনা #${p.no} বাতিল (${(p.total / 100).toFixed(2)} টাকা)`, purchaseId);
}
