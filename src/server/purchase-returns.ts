import { t } from "@/lib/i18n";
// সাপ্লায়ারকে মাল ফেরত: স্টক কমে, গড় কেনা দাম সেই হিসাবে বদলায়,
// সাপ্লায়ার নগদ ফেরত দিলে টাকা ঢোকে, বাকিটা তার দেনা থেকে কাটা যায়।
import { and, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { nextNumber } from "@/lib/counters";
import { searchWhere } from "@/lib/search";
import { ActionError, onceMoreIfClash } from "./errors";
import { entryDate, isUuid, postCash, postLedger } from "./ledger";
import { changeStock } from "./products";
import { avgCostAfterRemoving } from "./purchases";
import type { Actor } from "./types";

const PR = schema.purchaseReturns;

export type PurchaseReturnInput = {
  clientKey: string;
  date?: string;
  partyId: string;
  items: { productId: string; qty: number; price: number }[];
  refund: number; // সাপ্লায়ার নগদে কত ফেরত দিল
  refundMethod?: string;
  note?: string | null;
};

export async function createPurchaseReturn(actor: Actor, input: PurchaseReturnInput) {
  if (!isUuid(input.clientKey)) throw new ActionError(t("ফর্মটা আবার খুলুন"));
  if (!isUuid(input.partyId)) throw new ActionError(t("সাপ্লায়ার বেছে নিন"));
  const items = (input.items ?? []).filter((i) => i && i.qty > 0);
  if (!items.length) throw new ActionError(t("কোন মাল ফেরত যাচ্ছে সেটা দিন"));
  for (const i of items) {
    if (!isUuid(i.productId)) throw new ActionError(t("প্রোডাক্ট ঠিক নেই"));
    if (!(i.price >= 0)) throw new ActionError(t("দাম ঠিক নেই"));
  }
  const date = entryDate(input.date);

  return onceMoreIfClash(() =>
    db.transaction(async (tx) => {
      const [dup] = await tx.select().from(PR).where(and(eq(PR.shopId, actor.shopId), eq(PR.clientKey, input.clientKey)));
      if (dup) return dup;
      const [party] = await tx
        .select()
        .from(schema.parties)
        .where(and(eq(schema.parties.id, input.partyId), eq(schema.parties.shopId, actor.shopId)));
      if (!party || party.type !== "supplier") throw new ActionError(t("সাপ্লায়ার পাওয়া যায়নি"));

      const ids = [...new Set(items.map((i) => i.productId))];
      const prods = await tx
        .select()
        .from(schema.products)
        .where(and(eq(schema.products.shopId, actor.shopId), inArray(schema.products.id, ids)))
        .for("update");
      const byId = new Map(prods.map((p) => [p.id, p]));
      if (byId.size !== ids.length) throw new ActionError(t("কিছু প্রোডাক্ট পাওয়া যায়নি"));

      const lines = items.map((i) => ({ i, p: byId.get(i.productId)!, price: Math.round(i.price), total: Math.round(i.qty * i.price) }));
      const total = lines.reduce((s, l) => s + l.total, 0);
      const refund = Math.min(total, Math.max(0, Math.round(input.refund ?? 0)));
      const dueAdjusted = total - refund;
      const returnNo = await nextNumber(tx, actor.shopId, "purchase_return");
      const method = input.refundMethod || "cash";

      const [ret] = await tx
        .insert(PR)
        .values({
          shopId: actor.shopId,
          returnNo,
          date,
          partyId: party.id,
          total,
          refund,
          dueAdjusted,
          refundMethod: method,
          note: input.note?.trim() || null,
          clientKey: input.clientKey,
          createdBy: actor.userId,
        })
        .returning();

      await tx.insert(schema.purchaseReturnItems).values(
        lines.map((l) => ({
          shopId: actor.shopId,
          returnId: ret.id,
          productId: l.p.id,
          name: l.p.name,
          qty: l.i.qty,
          price: l.price,
          total: l.total,
          unitCost: l.p.avgCost,
        })),
      );

      const note = `কেনা ফেরত #${returnNo}`;
      for (const l of lines) {
        const cur = byId.get(l.p.id)!;
        if (cur.isService) continue;
        const avg = avgCostAfterRemoving(cur.stock, cur.avgCost, l.i.qty, l.price);
        if (avg !== cur.avgCost) await tx.update(schema.products).set({ avgCost: avg }).where(eq(schema.products.id, cur.id));
        await changeStock(tx, actor, { productId: cur.id, qty: -l.i.qty, kind: "purchase_return", refId: ret.id, unitCost: l.price, note });
        byId.set(cur.id, { ...cur, stock: cur.stock - l.i.qty, avgCost: avg });
      }
      await postCash(tx, actor, { date, method, direction: "in", amount: refund, kind: "purchase_return", refId: ret.id, partyId: party.id, note });
      if (dueAdjusted > 0) {
        await postLedger(tx, actor, { partyId: party.id, date, kind: "purchase_return", amount: dueAdjusted, refId: ret.id, note });
      }
      return ret;
    }),
  );
}

export async function listPurchaseReturns(shopId: string, o: { from?: string; to?: string; q?: string; limit?: number; offset?: number } = {}) {
  const conds = [eq(PR.shopId, shopId)];
  if (o.from) conds.push(gte(PR.date, o.from));
  if (o.to) conds.push(lte(PR.date, o.to));
  const s = o.q ? searchWhere(schema.parties.searchText, o.q) : undefined;
  if (s) conds.push(s);
  const where = and(...conds);
  const rows = await db
    .select({ ret: PR, party: schema.parties.name })
    .from(PR)
    .innerJoin(schema.parties, eq(schema.parties.id, PR.partyId))
    .where(where)
    .orderBy(desc(PR.date), desc(PR.returnNo))
    .limit(o.limit ?? 50)
    .offset(o.offset ?? 0);
  const [agg] = await db
    .select({ count: sql<number>`count(*)::int`, total: sql<number>`coalesce(sum(${PR.total}), 0)::float8` })
    .from(PR)
    .innerJoin(schema.parties, eq(schema.parties.id, PR.partyId))
    .where(where);
  return { rows, ...agg };
}

export async function getPurchaseReturn(shopId: string, id: string) {
  const [row] = await db
    .select({ ret: PR, party: schema.parties })
    .from(PR)
    .innerJoin(schema.parties, eq(schema.parties.id, PR.partyId))
    .where(and(eq(PR.id, id), eq(PR.shopId, shopId)));
  if (!row) return null;
  const items = await db.select().from(schema.purchaseReturnItems).where(eq(schema.purchaseReturnItems.returnId, id));
  return { ...row, items };
}
