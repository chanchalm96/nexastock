import { t as tr } from "@/lib/i18n";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db, schema, type Tx } from "@/db";
import { nextNumber } from "@/lib/counters";
import { searchWhere } from "@/lib/search";
import { computeSale, lineTotal } from "@/lib/sale-math";
import { ActionError, onceMoreIfClash } from "./errors";
import { entryDate, isDate, isUuid } from "./ledger";
import type { Actor } from "./types";

const Q = schema.quotations;

export type QuotationInput = {
  clientKey: string;
  date?: string;
  validUntil?: string | null;
  partyId?: string | null;
  customerName?: string | null;
  items: { productId: string; qty: number; price: number; discount?: number }[];
  discount?: number;
  deliveryFee?: number;
  note?: string | null;
};

// কোটেশন সেভ: শুধু দাম লেখা থাকে, স্টক, ক্যাশ বা বাকিতে কিছু বদলায় না
export async function createQuotation(actor: Actor, input: QuotationInput) {
  if (!isUuid(input.clientKey)) throw new ActionError(tr("ফর্মটা আবার খুলুন"));
  const items = (input.items ?? []).filter((i) => i && i.qty);
  if (!items.length) throw new ActionError(tr("অন্তত একটা প্রোডাক্ট যোগ করুন"));
  for (const i of items) {
    if (!isUuid(i.productId)) throw new ActionError(tr("প্রোডাক্ট ঠিক নেই"));
    if (!(i.qty > 0)) throw new ActionError(tr("পরিমাণ শূন্যের বেশি হতে হবে"));
    if (!(i.price >= 0)) throw new ActionError(tr("দাম ঠিক নেই"));
  }
  const date = entryDate(input.date);
  const validUntil = input.validUntil && isDate(input.validUntil) ? input.validUntil : null;
  if (validUntil && validUntil < date) throw new ActionError(tr("মেয়াদের তারিখ কোটেশনের তারিখের আগে হতে পারে না"));
  const t = computeSale({ ...input, payments: [] });
  if ((input.discount ?? 0) > t.subtotal + (input.deliveryFee ?? 0)) throw new ActionError(tr("ছাড় বিলের চেয়ে বেশি হতে পারে না"));

  return onceMoreIfClash(() =>
    db.transaction(async (tx) => {
      const [dup] = await tx.select().from(Q).where(and(eq(Q.shopId, actor.shopId), eq(Q.clientKey, input.clientKey)));
      if (dup) return { quotation: dup, duplicate: true };

      let partyId: string | null = null;
      if (input.partyId) {
        const [p] = await tx
          .select({ id: schema.parties.id })
          .from(schema.parties)
          .where(and(eq(schema.parties.id, input.partyId), eq(schema.parties.shopId, actor.shopId)));
        if (!p) throw new ActionError(tr("কাস্টমার পাওয়া যায়নি"));
        partyId = p.id;
      }
      const ids = [...new Set(items.map((i) => i.productId))];
      const prods = await tx
        .select({ id: schema.products.id, name: schema.products.name, unit: schema.products.unit })
        .from(schema.products)
        .where(and(eq(schema.products.shopId, actor.shopId), inArray(schema.products.id, ids)));
      const byId = new Map(prods.map((p) => [p.id, p]));
      if (byId.size !== ids.length) throw new ActionError(tr("কিছু প্রোডাক্ট পাওয়া যায়নি, পেজটা রিফ্রেশ করুন"));

      const quoteNo = await nextNumber(tx, actor.shopId, "quotation");
      const [quotation] = await tx
        .insert(Q)
        .values({
          shopId: actor.shopId,
          quoteNo,
          date,
          validUntil,
          partyId,
          customerName: input.customerName?.trim() || null,
          subtotal: t.subtotal,
          discount: Math.max(0, Math.round(input.discount ?? 0)),
          deliveryFee: Math.max(0, Math.round(input.deliveryFee ?? 0)),
          total: t.total,
          note: input.note?.trim() || null,
          clientKey: input.clientKey,
          createdBy: actor.userId,
        })
        .returning();
      await tx.insert(schema.quotationItems).values(
        items.map((i) => {
          const p = byId.get(i.productId)!;
          return {
            shopId: actor.shopId,
            quotationId: quotation.id,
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
      return { quotation, duplicate: false };
    }),
  );
}

export async function getQuotation(shopId: string, id: string) {
  const [row] = await db
    .select({ quotation: Q, party: schema.parties, by: schema.users.name, saleNo: schema.sales.invoiceNo })
    .from(Q)
    .leftJoin(schema.parties, eq(schema.parties.id, Q.partyId))
    .leftJoin(schema.users, eq(schema.users.id, Q.createdBy))
    .leftJoin(schema.sales, eq(schema.sales.id, Q.saleId))
    .where(and(eq(Q.id, id), eq(Q.shopId, shopId)));
  if (!row) return null;
  const items = await db
    .select({ item: schema.quotationItems, product: schema.products })
    .from(schema.quotationItems)
    .leftJoin(schema.products, eq(schema.products.id, schema.quotationItems.productId))
    .where(and(eq(schema.quotationItems.shopId, shopId), eq(schema.quotationItems.quotationId, id)));
  return { ...row, items };
}

export async function listQuotations(shopId: string, o: { q?: string; status?: string; limit?: number; offset?: number } = {}) {
  const conds = [eq(Q.shopId, shopId)];
  if (o.status === "open" || o.status === "converted" || o.status === "cancelled") conds.push(eq(Q.status, o.status));
  if (o.q?.trim()) {
    const n = Number(o.q.replace(/[^\d]/g, ""));
    const s = searchWhere(schema.parties.searchText, o.q);
    conds.push(n && /^\s*#?\d+\s*$/.test(o.q) ? eq(Q.quoteNo, n) : sql`(${s ?? sql`false`} or ${Q.customerName} ilike ${`%${o.q.trim()}%`})`);
  }
  const where = and(...conds);
  const rows = await db
    .select({ quotation: Q, party: schema.parties.name })
    .from(Q)
    .leftJoin(schema.parties, eq(schema.parties.id, Q.partyId))
    .where(where)
    .orderBy(desc(Q.date), desc(Q.quoteNo))
    .limit(o.limit ?? 50)
    .offset(o.offset ?? 0);
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(Q).leftJoin(schema.parties, eq(schema.parties.id, Q.partyId)).where(where);
  return { rows, count };
}

export async function cancelQuotation(actor: Actor, id: string) {
  const [q] = await db
    .update(Q)
    .set({ status: "cancelled" })
    .where(and(eq(Q.id, id), eq(Q.shopId, actor.shopId), eq(Q.status, "open")))
    .returning({ id: Q.id });
  if (!q) throw new ActionError(tr("এই কোটেশন আর বাতিল করা যায় না"));
}

// বিক্রি সেভ হওয়ার একই ট্রানজেকশনে কোটেশনকে "বিক্রি হয়েছে" করা
export async function markConverted(tx: Tx, shopId: string, quotationId: string, saleId: string) {
  if (!isUuid(quotationId)) return;
  await tx
    .update(Q)
    .set({ status: "converted", saleId })
    .where(and(eq(Q.id, quotationId), eq(Q.shopId, shopId), eq(Q.status, "open")));
}
