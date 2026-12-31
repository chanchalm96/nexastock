// প্রোডাক্টের তালিকায় একসাথে বাছা মালের কাজ: ক্যাটাগরি/ঘর বদল, বিক্রি দাম বদল, বন্ধ/চালু, মোছা।
// সব কাজ দোকানের নিজের প্রোডাক্টেই (shop_id), এক ট্রানজেকশনে। গড় কেনা দাম, স্টক আর পুরোনো বিলে হাত পড়ে না।
import { t } from "@/lib/i18n";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema, type Tx } from "@/db";
import { productSearchText } from "@/lib/search";
import { ActionError } from "./errors";
import type { Actor } from "./types";
import { logActivity } from "./activity";
import { getCategories, getFields } from "./products";

const P = schema.products;
export const BULK_MAX = 5000;

function cleanIds(ids: string[]) {
  const u = [...new Set(ids.filter((x) => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x)))];
  if (!u.length) throw new ActionError(t("কোনো প্রোডাক্ট বাছা হয়নি"));
  if (u.length > BULK_MAX) throw new ActionError(t("একবারে সর্বোচ্চ {0}টা", BULK_MAX));
  return u;
}

async function searchCtx(shopId: string) {
  const fields = await getFields(shopId);
  const keys = fields.filter((f) => f.searchable).map((f) => f.key);
  const cats = new Map((await getCategories(shopId)).map((c) => [c.id, c.name]));
  return { fields, keys, cats };
}

/** ক্যাটাগরি বদল (null = ক্যাটাগরি ছাড়া) */
export async function bulkSetCategory(actor: Actor, ids: string[], categoryId: string | null) {
  const list = cleanIds(ids);
  const { keys, cats } = await searchCtx(actor.shopId);
  if (categoryId && !cats.has(categoryId)) throw new ActionError(t("ক্যাটাগরি পাওয়া যায়নি"));
  const n = await db.transaction(async (tx) => {
    const rows = await tx.select().from(P).where(and(eq(P.shopId, actor.shopId), inArray(P.id, list)));
    for (const p of rows) {
      const searchText = productSearchText({ name: p.name, code: p.code, category: categoryId ? cats.get(categoryId) : null, attributes: p.attributes, searchableKeys: keys });
      await tx.update(P).set({ categoryId, searchText, updatedAt: new Date() }).where(and(eq(P.id, p.id), eq(P.shopId, actor.shopId)));
    }
    return rows.length;
  });
  await logActivity(actor, "product_bulk", `${n}টা প্রোডাক্টের ক্যাটাগরি: ${categoryId ? cats.get(categoryId) : "ক্যাটাগরি ছাড়া"}`);
  return { count: n };
}

/** বাড়তি ঘরের মান বদল (যেমন ব্র্যান্ড); খালি মান দিলে ঘরটা মুছে যায় */
export async function bulkSetField(actor: Actor, ids: string[], key: string, value: string) {
  const list = cleanIds(ids);
  const { fields, keys, cats } = await searchCtx(actor.shopId);
  const field = fields.find((f) => f.key === key);
  if (!field) throw new ActionError(t("ঘরটা পাওয়া যায়নি"));
  const v = value.trim().slice(0, 200);
  const n = await db.transaction(async (tx) => {
    const rows = await tx.select().from(P).where(and(eq(P.shopId, actor.shopId), inArray(P.id, list)));
    for (const p of rows) {
      const attributes = { ...p.attributes };
      if (v) attributes[key] = v;
      else delete attributes[key];
      const searchText = productSearchText({ name: p.name, code: p.code, category: p.categoryId ? cats.get(p.categoryId) : null, attributes, searchableKeys: keys });
      await tx.update(P).set({ attributes, searchText, updatedAt: new Date() }).where(and(eq(P.id, p.id), eq(P.shopId, actor.shopId)));
    }
    return rows.length;
  });
  await logActivity(actor, "product_bulk", `${n}টা প্রোডাক্টের ${field.label}: ${v || "খালি"}`);
  return { count: n };
}

export type PriceChange = { mode: "pct" | "amt"; dir: 1 | -1; value: number };

/** নতুন বিক্রি দাম: শতাংশ (value = শতাংশ×১০০) বা টাকা (value = পয়সা), কম দিকে শূন্যের নিচে নামে না */
export function newSalePrice(old: number, c: PriceChange): number {
  const delta = c.mode === "pct" ? Math.round((old * c.value) / 10000) : c.value;
  return Math.max(0, old + c.dir * delta);
}

function checkChange(c: PriceChange) {
  if (c.mode !== "pct" && c.mode !== "amt") throw new ActionError(t("কীভাবে বদলাবে বাছুন"));
  if (c.dir !== 1 && c.dir !== -1) throw new ActionError(t("বাড়াবেন না কমাবেন বাছুন"));
  if (!Number.isInteger(c.value) || c.value <= 0) throw new ActionError(t("সঠিক সংখ্যা দিন"));
  if (c.mode === "pct" && c.value > 100000) throw new ActionError(t("শতাংশ ১০০০-এর বেশি হতে পারে না"));
}

/** বিক্রি দাম বদলের আগে দেখানো: কয়টা বদলাবে, কয়টা কেনা দামের নিচে যাবে */
export async function previewBulkPrice(shopId: string, ids: string[], c: PriceChange) {
  const list = cleanIds(ids);
  checkChange(c);
  const rows = await db
    .select({ id: P.id, name: P.name, salePrice: P.salePrice, avgCost: P.avgCost, purchasePrice: P.purchasePrice, isService: P.isService })
    .from(P)
    .where(and(eq(P.shopId, shopId), inArray(P.id, list)));
  const out = rows.map((p) => ({ ...p, next: newSalePrice(p.salePrice, c) }));
  const belowCost = out.filter((p) => !p.isService && p.next < (p.avgCost || p.purchasePrice));
  return {
    count: out.length,
    changed: out.filter((p) => p.next !== p.salePrice).length,
    belowCost: belowCost.length,
    samples: out.slice(0, 5).map((p) => ({ name: p.name, from: p.salePrice, to: p.next })),
  };
}

/** বিক্রি দাম বদল; শুধু products.sale_price, তাই আগের বিল, লাভ আর গড় কেনা দাম যেমন ছিল তেমনই থাকে */
export async function bulkPrice(actor: Actor, ids: string[], c: PriceChange) {
  const list = cleanIds(ids);
  checkChange(c);
  const n = await db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: P.id, salePrice: P.salePrice })
      .from(P)
      .where(and(eq(P.shopId, actor.shopId), inArray(P.id, list)))
      .for("update");
    let changed = 0;
    for (const p of rows) {
      const next = newSalePrice(p.salePrice, c);
      if (next === p.salePrice) continue;
      await tx.update(P).set({ salePrice: next, updatedAt: new Date() }).where(and(eq(P.id, p.id), eq(P.shopId, actor.shopId)));
      changed++;
    }
    return changed;
  });
  const how = c.mode === "pct" ? `${c.value / 100}%` : `${c.value / 100} টাকা`;
  await logActivity(actor, "price_change", `${n}টা প্রোডাক্টের বিক্রি দাম ${how} ${c.dir > 0 ? "বাড়ানো" : "কমানো"} (একসাথে)`);
  return { count: n };
}

/** বন্ধ/চালু: বন্ধ মাল তালিকা, সার্চ আর বিক্রির পাতায় আসে না; হিসাব যেমন ছিল থাকে */
export async function bulkActive(actor: Actor, ids: string[], active: boolean) {
  const list = cleanIds(ids);
  const res = await db
    .update(P)
    .set({ active, updatedAt: new Date() })
    .where(and(eq(P.shopId, actor.shopId), inArray(P.id, list)))
    .returning({ id: P.id });
  await logActivity(actor, "product_bulk", `${res.length}টা প্রোডাক্ট ${active ? "চালু" : "বন্ধ"} করা হলো`);
  return { count: res.length };
}

/** যে মালের কোনো লেনদেন আছে (বিক্রি, কেনা, ফেরত, কোটেশন, অর্ডার বা স্টকের কোনো এন্ট্রি) সেটা মোছা যায় না */
export async function usedProductIds(shopId: string, ids: string[], q: Tx | typeof db = db) {
  const used = new Set<string>();
  if (!ids.length) return used;
  const tables = [schema.stockMoves, schema.saleItems, schema.purchaseItems, schema.saleReturnItems, schema.purchaseReturnItems, schema.quotationItems, schema.orderItems] as const;
  for (const T of tables) {
    const rows = await q
      .selectDistinct({ id: T.productId })
      .from(T)
      .where(and(eq(T.shopId, shopId), inArray(T.productId, ids)));
    for (const r of rows) if (r.id) used.add(r.id);
  }
  return used;
}

/**
 * মোছা: যে মালের কখনো কোনো লেনদেন হয়নি আর স্টক শূন্য, সেটাই আসলে মোছে।
 * বাকিগুলো (পুরোনো বিল, কেনা, ফেরত, শুরুর স্টক বা স্টক আছে) বন্ধ হয়ে যায়: তালিকা, সার্চ আর বিক্রি/কেনার পাতায় আসে না,
 * কিন্তু পুরোনো বিল, রিপোর্ট আর স্টকের দামে নাম আর হিসাব থেকে যায়, "বন্ধ করা মাল" থেকে আবার চালু করা যায়।
 */
export async function bulkDelete(actor: Actor, ids: string[]) {
  const list = cleanIds(ids);
  const r = await db.transaction(async (tx) => {
    const own = await tx
      .select({ id: P.id, name: P.name, stock: P.stock, active: P.active })
      .from(P)
      .where(and(eq(P.shopId, actor.shopId), inArray(P.id, list)))
      .for("update");
    const used = await usedProductIds(actor.shopId, own.map((p) => p.id), tx);
    const del = own.filter((p) => !used.has(p.id) && Number(p.stock) === 0);
    const arc = own.filter((p) => !del.includes(p));
    if (del.length) await tx.delete(P).where(and(eq(P.shopId, actor.shopId), inArray(P.id, del.map((p) => p.id))));
    if (arc.length) await tx.update(P).set({ active: false, updatedAt: new Date() }).where(and(eq(P.shopId, actor.shopId), inArray(P.id, arc.map((p) => p.id))));
    return { del, arc };
  });
  const names = (l: { name: string }[]) => `${l.slice(0, 5).map((p) => p.name).join(", ")}${l.length > 5 ? " …" : ""}`;
  if (r.del.length) await logActivity(actor, "product_bulk", `${r.del.length}টা প্রোডাক্ট মোছা হলো (কোনো লেনদেন ছিল না): ${names(r.del)}`);
  if (r.arc.length) await logActivity(actor, "product_bulk", `${r.arc.length}টা প্রোডাক্ট বন্ধ করা হলো (হিসাব আছে বলে মোছা হয়নি): ${names(r.arc)}`);
  return { deleted: r.del.length, archived: r.arc.length };
}
