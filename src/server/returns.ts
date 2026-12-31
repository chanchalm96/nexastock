import { t } from "@/lib/i18n";
import { and, desc, eq, inArray, sql, gte, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import { todayDhaka } from "@/lib/format";
import { nextNumber } from "@/lib/counters";
import { ActionError, onceMoreIfClash } from "./errors";
import { isDate, isUuid, postCash, postLedger, entryDate } from "./ledger";
import { changeStock } from "./products";
import { newAvgCost } from "./purchases";
import type { Actor } from "./types";
import { logActivity } from "./activity";

const R = schema.saleReturns;

export type ReturnInput = {
  clientKey: string;
  date?: string;
  saleId?: string | null; // কোন ইনভয়েসের মাল (ঐচ্ছিক)
  partyId?: string | null;
  items: { productId: string; saleItemId?: string | null; qty: number; price: number }[];
  refund: number; // নগদে কত ফেরত দেওয়া হলো; বাকিটা কাস্টমারের বাকি থেকে কাটা হবে
  refundMethod?: string;
  note?: string | null;
};

async function createSaleReturnInner(actor: Actor, input: ReturnInput) {
  if (!isUuid(input.clientKey)) throw new ActionError(t("ফর্মটা আবার খুলুন"));
  const items = (input.items ?? []).filter((i) => i && i.qty > 0);
  if (!items.length) throw new ActionError(t("কোন মাল ফেরত হচ্ছে সেটা দিন"));
  const date = entryDate(input.date);

  return onceMoreIfClash(() => db.transaction(async (tx) => {
    const [dup] = await tx.select().from(R).where(and(eq(R.shopId, actor.shopId), eq(R.clientKey, input.clientKey)));
    if (dup) return dup;

    let sale: typeof schema.sales.$inferSelect | null = null;
    let partyId = input.partyId || null;
    const saleItems = new Map<string, typeof schema.saleItems.$inferSelect>();
    if (input.saleId) {
      [sale] = await tx
        .select()
        .from(schema.sales)
        .where(and(eq(schema.sales.id, input.saleId), eq(schema.sales.shopId, actor.shopId)))
        .for("update");
      if (!sale) throw new ActionError(t("ইনভয়েস পাওয়া যায়নি"));
      if (sale.voidedAt) throw new ActionError(t("এই বিক্রি বাতিল করা, ফেরত নেওয়া যাবে না"));
      partyId = sale.partyId;
      const rows = await tx.select().from(schema.saleItems).where(eq(schema.saleItems.saleId, sale.id)).for("update");
      rows.forEach((r) => saleItems.set(r.id, r));
    }
    if (partyId) {
      const [p] = await tx
        .select({ id: schema.parties.id })
        .from(schema.parties)
        .where(and(eq(schema.parties.id, partyId), eq(schema.parties.shopId, actor.shopId)));
      if (!p) throw new ActionError(t("কাস্টমার পাওয়া যায়নি"));
    }

    const ids = [...new Set(items.map((i) => i.productId))];
    if (!ids.every(isUuid)) throw new ActionError(t("প্রোডাক্ট ঠিক নেই"));
    const prods = await tx
      .select()
      .from(schema.products)
      .where(and(eq(schema.products.shopId, actor.shopId), inArray(schema.products.id, ids)))
      .for("update");
    const byId = new Map(prods.map((p) => [p.id, p]));

    // বিলে ছাড় থাকলে ফেরতের দামও সেই অনুপাতে কম (ডেলিভারি চার্জ ফেরত হয় না)
    const billFactor = sale && sale.subtotal > 0 ? Math.min(1, Math.max(0, (sale.subtotal - sale.discount) / sale.subtotal)) : 1;
    const taken = new Map<string, number>(); // একই লাইন দুইবার এলে মোট হিসাব
    let total = 0;
    let costTotal = 0;
    const lines = items.map((i) => {
      const p = byId.get(i.productId);
      if (!p) throw new ActionError(t("প্রোডাক্ট পাওয়া যায়নি"));
      let unitCost = p.avgCost;
      let price = Math.round(i.price);
      if (sale) {
        const si = i.saleItemId ? saleItems.get(i.saleItemId) : undefined;
        if (!si || si.productId !== p.id) throw new ActionError(t("\"{0}\" এই ইনভয়েসে নেই", p.name));
        const left = si.qty - si.returnedQty - (taken.get(si.id) ?? 0);
        if (i.qty > left + 1e-9) throw new ActionError(t("\"{0}\" সর্বোচ্চ {1}টা ফেরত নেওয়া যায়", p.name, Math.max(0, left)));
        taken.set(si.id, (taken.get(si.id) ?? 0) + i.qty);
        unitCost = si.unitCost;
        // লাইনে বা বিলে ছাড় থাকলে ফেরতের দামও সেই অনুপাতে
        const unit = (si.total * billFactor) / si.qty;
        price = Math.round(unit);
        const lt = Math.round(i.qty * unit);
        total += lt;
        costTotal += Math.round(i.qty * unitCost);
        return { i, p, price, unitCost, total: lt };
      }
      const lt = Math.round(i.qty * price);
      total += lt;
      costTotal += Math.round(i.qty * unitCost);
      return { i, p, price, unitCost, total: lt };
    });

    const refund = Math.min(total, Math.max(0, Math.round(input.refund ?? 0)));
    const dueAdjusted = total - refund;
    if (dueAdjusted > 0 && !partyId) throw new ActionError(t("কাস্টমার ছাড়া পুরো টাকা নগদে ফেরত দিতে হবে"));

    const returnNo = await nextNumber(tx, actor.shopId, "sale_return");
    const [ret] = await tx
      .insert(R)
      .values({
        shopId: actor.shopId,
        returnNo,
        date,
        saleId: sale?.id ?? null,
        partyId,
        total,
        refund,
        dueAdjusted,
        costTotal,
        note: input.note?.trim() || null,
        clientKey: input.clientKey,
        createdBy: actor.userId,
      })
      .returning();

    await tx.insert(schema.saleReturnItems).values(
      lines.map((l) => ({
        shopId: actor.shopId,
        returnId: ret.id,
        saleItemId: l.i.saleItemId || null,
        productId: l.p.id,
        name: l.p.name,
        qty: l.i.qty,
        price: l.price,
        total: l.total,
        unitCost: l.unitCost,
      })),
    );

    for (const l of lines) {
      if (!l.p.isService) {
        // ফেরত আসা মাল তার কেনা দামে স্টকে ঢোকে, তাই গড় কেনা দামও সেই হিসাবে
        const cur = byId.get(l.p.id)!;
        const avg = newAvgCost(cur.stock, cur.avgCost, l.i.qty, l.unitCost);
        if (avg !== cur.avgCost) await tx.update(schema.products).set({ avgCost: avg }).where(eq(schema.products.id, cur.id));
        await changeStock(tx, actor, { productId: l.p.id, qty: l.i.qty, kind: "sale_return", refId: ret.id, unitCost: l.unitCost });
        byId.set(cur.id, { ...cur, stock: cur.stock + l.i.qty, avgCost: avg });
      }
      if (sale && l.i.saleItemId) {
        await tx
          .update(schema.saleItems)
          .set({ returnedQty: sql`${schema.saleItems.returnedQty} + ${l.i.qty}` })
          .where(eq(schema.saleItems.id, l.i.saleItemId));
      }
    }
    if (sale) {
      await tx
        .update(schema.sales)
        .set({ returnedTotal: sql`${schema.sales.returnedTotal} + ${total}` })
        .where(eq(schema.sales.id, sale.id));
    }
    await postCash(tx, actor, { date, method: input.refundMethod || "cash", direction: "out", amount: refund, kind: "sale_return", refId: ret.id, partyId });
    if (partyId && dueAdjusted) {
      await postLedger(tx, actor, { partyId, date, kind: "sale_return", amount: -dueAdjusted, refId: ret.id, note: `ফেরত #${returnNo}` });
    }
    return ret;
  }));
}

export async function listReturns(shopId: string, o: { from?: string; to?: string; limit?: number } = {}) {
  const conds = [eq(R.shopId, shopId)];
  if (o.from) conds.push(gte(R.date, o.from));
  if (o.to) conds.push(lte(R.date, o.to));
  return db
    .select({ ret: R, party: schema.parties.name, invoiceNo: schema.sales.invoiceNo })
    .from(R)
    .leftJoin(schema.parties, eq(schema.parties.id, R.partyId))
    .leftJoin(schema.sales, eq(schema.sales.id, R.saleId))
    .where(and(...conds))
    .orderBy(desc(R.date), desc(R.returnNo))
    .limit(o.limit ?? 100);
}

export async function getReturn(shopId: string, id: string) {
  const [row] = await db
    .select({ ret: R, party: schema.parties.name, invoiceNo: schema.sales.invoiceNo })
    .from(R)
    .leftJoin(schema.parties, eq(schema.parties.id, R.partyId))
    .leftJoin(schema.sales, eq(schema.sales.id, R.saleId))
    .where(and(eq(R.id, id), eq(R.shopId, shopId)));
  if (!row) return null;
  const items = await db.select().from(schema.saleReturnItems).where(eq(schema.saleReturnItems.returnId, id));
  return { ...row, items };
}

export async function createSaleReturn(actor: Actor, input: ReturnInput) {
  const ret = await createSaleReturnInner(actor, input);
  await logActivity(actor, "sale_return", `মাল ফেরত #${ret.returnNo} (${(ret.total / 100).toFixed(2)} টাকা)`, ret.id);
  return ret;
}
