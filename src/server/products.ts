import { t } from "@/lib/i18n";
import { sortByStock, type StockSort } from "@/lib/stock-sort";
import { and, asc, desc, eq, inArray, sql, lte, isNotNull } from "drizzle-orm";
import { db, schema, type Tx } from "@/db";
import { productSearchText } from "@/lib/search";
import { broadSearch } from "@/lib/search-text";
import { ActionError } from "./errors";
import type { Actor } from "./types";
import { logActivity } from "./activity";

const P = schema.products;

export type ProductInput = {
  name: string;
  code?: string | null;
  categoryId?: string | null;
  unit?: string;
  purchasePrice?: number; // পয়সা
  salePrice?: number;
  lowStock?: number | null;
  attributes?: Record<string, string>;
  isService?: boolean;
  openingStock?: number; // শুধু নতুন প্রোডাক্টে
  wholesalePrice?: number | null; // পয়সা, না থাকলে null
  mrp?: number | null;
  discount?: number | null; // প্রতি পিসে: পয়সা, বা discountPct হলে শতাংশ×১০০
  discountPct?: boolean;
  active?: boolean; // শুধু নতুন প্রোডাক্টে
};

export async function getFields(shopId: string, tx: Tx | typeof db = db) {
  return tx
    .select()
    .from(schema.productFields)
    .where(and(eq(schema.productFields.shopId, shopId), eq(schema.productFields.active, true)))
    .orderBy(asc(schema.productFields.sort), asc(schema.productFields.createdAt));
}

export async function getCategories(shopId: string) {
  return db.select().from(schema.categories).where(eq(schema.categories.shopId, shopId)).orderBy(asc(schema.categories.name));
}

async function categoryName(tx: Tx | typeof db, shopId: string, id: string | null | undefined) {
  if (!id) return null;
  const [c] = await tx
    .select({ name: schema.categories.name })
    .from(schema.categories)
    .where(and(eq(schema.categories.id, id), eq(schema.categories.shopId, shopId)));
  if (!c) throw new ActionError(t("ক্যাটাগরি পাওয়া যায়নি"));
  return c.name;
}

function cleanAttrs(attrs: Record<string, string> | undefined, keys: string[]) {
  const out: Record<string, string> = {};
  for (const k of keys) {
    const v = attrs?.[k]?.toString().trim();
    if (v) out[k] = v;
  }
  return out;
}

function validate(input: ProductInput) {
  const name = input.name?.trim();
  if (!name) throw new ActionError(t("প্রোডাক্টের নাম লিখুন"));
  if ((input.salePrice ?? 0) < 0 || (input.purchasePrice ?? 0) < 0 || (input.wholesalePrice ?? 0) < 0 || (input.mrp ?? 0) < 0)
    throw new ActionError(t("দাম মাইনাস হতে পারে না"));
  return { name, code: input.code?.trim() || null };
}

async function assertCodeFree(tx: Tx, shopId: string, code: string | null, exceptId?: string) {
  if (!code) return;
  const rows = await tx.select({ id: P.id, name: P.name }).from(P).where(and(eq(P.shopId, shopId), eq(P.code, code)));
  const other = rows.find((r) => r.id !== exceptId);
  if (other) throw new ActionError(t("এই কোড আগেই \"{0}\" প্রোডাক্টে আছে", other.name));
}

function cleanDiscount(input: ProductInput): number | null {
  const v = Math.round(input.discount ?? 0);
  if (!v || v < 0) return null;
  if (input.discountPct && v > 10000) throw new ActionError(t("ছাড় ১০০%-এর বেশি হতে পারে না"));
  if (!input.discountPct && input.salePrice && v > input.salePrice) throw new ActionError(t("ছাড় বিক্রি দামের চেয়ে বেশি হতে পারে না"));
  return v;
}

export async function createProduct(actor: Actor, input: ProductInput) {
  const { name, code } = validate(input);
  return db.transaction(async (tx) => {
    await assertCodeFree(tx, actor.shopId, code);
    const fields = await getFields(actor.shopId, tx);
    const attributes = cleanAttrs(input.attributes, fields.map((f) => f.key));
    const cat = await categoryName(tx, actor.shopId, input.categoryId);
    const opening = input.isService ? 0 : Math.max(0, input.openingStock ?? 0);
    const [p] = await tx
      .insert(P)
      .values({
        shopId: actor.shopId,
        name,
        code,
        categoryId: input.categoryId || null,
        unit: input.unit?.trim() || "পিস",
        purchasePrice: input.purchasePrice ?? 0,
        avgCost: input.purchasePrice ?? 0,
        salePrice: input.salePrice ?? 0,
        wholesalePrice: input.wholesalePrice || null,
        mrp: input.mrp || null,
        discount: cleanDiscount(input),
        discountPct: !!input.discountPct && !!cleanDiscount(input),
        active: input.active ?? true,
        lowStock: input.lowStock ?? null,
        stock: opening,
        attributes,
        isService: !!input.isService,
        searchText: productSearchText({
          name,
          code,
          category: cat,
          attributes,
          searchableKeys: fields.filter((f) => f.searchable).map((f) => f.key),
        }),
      })
      .returning();
    if (opening) {
      await tx.insert(schema.stockMoves).values({
        shopId: actor.shopId,
        productId: p.id,
        qty: opening,
        kind: "opening",
        unitCost: p.avgCost,
        userId: actor.userId,
        note: "শুরুর স্টক",
      });
    }
    return p;
  });
}

async function updateProductInner(actor: Actor, id: string, input: ProductInput) {
  const { name, code } = validate(input);
  return db.transaction(async (tx) => {
    const [old] = await tx.select().from(P).where(and(eq(P.id, id), eq(P.shopId, actor.shopId)));
    if (!old) throw new ActionError(t("প্রোডাক্ট পাওয়া যায়নি"));
    await assertCodeFree(tx, actor.shopId, code, id);
    const fields = await getFields(actor.shopId, tx);
    // বন্ধ করা ঘরের পুরোনো মান রেখে দাও, চালু ঘরগুলো নতুন মান দিয়ে বদলাও
    const activeKeys = fields.map((f) => f.key);
    const kept = Object.fromEntries(Object.entries(old.attributes).filter(([k]) => !activeKeys.includes(k)));
    const attributes = { ...kept, ...cleanAttrs(input.attributes, activeKeys) };
    const cat = await categoryName(tx, actor.shopId, input.categoryId);
    const purchasePrice = input.purchasePrice ?? old.purchasePrice;
    const [p] = await tx
      .update(P)
      .set({
        name,
        code,
        categoryId: input.categoryId || null,
        unit: input.unit?.trim() || old.unit,
        purchasePrice,
        // কোনো কেনা না হয়ে থাকলে গড় দামও হাতে বসানো দাম
        avgCost: old.avgCost === 0 ? purchasePrice : old.avgCost,
        salePrice: input.salePrice ?? old.salePrice,
        wholesalePrice: input.wholesalePrice === undefined ? old.wholesalePrice : input.wholesalePrice || null,
        mrp: input.mrp === undefined ? old.mrp : input.mrp || null,
        ...(input.discount === undefined ? {} : { discount: cleanDiscount(input), discountPct: !!input.discountPct && !!cleanDiscount(input) }),
        lowStock: input.lowStock ?? null,
        attributes,
        isService: input.isService ?? old.isService,
        searchText: productSearchText({
          name,
          code,
          category: cat,
          attributes,
          searchableKeys: fields.filter((f) => f.searchable).map((f) => f.key),
        }),
        updatedAt: new Date(),
      })
      .where(and(eq(P.id, id), eq(P.shopId, actor.shopId)))
      .returning();
    return p;
  });
}

export async function setProductActive(actor: Actor, id: string, active: boolean) {
  await db.update(P).set({ active, updatedAt: new Date() }).where(and(eq(P.id, id), eq(P.shopId, actor.shopId)));
}

// স্টক গুনে নতুন সংখ্যা বসানো (হারানো, নষ্ট, গণনার পার্থক্য)
async function adjustStockInner(actor: Actor, id: string, newStock: number, note: string) {
  if (!Number.isFinite(newStock)) throw new ActionError(t("সঠিক সংখ্যা দিন"));
  return db.transaction(async (tx) => {
    const [p] = await tx
      .select()
      .from(P)
      .where(and(eq(P.id, id), eq(P.shopId, actor.shopId)))
      .for("update");
    if (!p) throw new ActionError(t("প্রোডাক্ট পাওয়া যায়নি"));
    const diff = Math.round((newStock - p.stock) * 1000) / 1000;
    if (diff === 0) return p;
    await changeStock(tx, actor, { productId: id, qty: diff, kind: "adjust", unitCost: p.avgCost, note: note || "স্টক ঠিক করা" });
    return { ...p, stock: newStock };
  });
}

// স্টক বদলানোর একমাত্র পথ: stock_moves-এ লেখা আর products.stock বদলানো একসাথে
export async function changeStock(
  tx: Tx,
  actor: Actor,
  m: { productId: string; qty: number; kind: schema_StockKind; refId?: string; unitCost?: number; note?: string },
) {
  await tx.insert(schema.stockMoves).values({
    shopId: actor.shopId,
    productId: m.productId,
    qty: m.qty,
    kind: m.kind,
    refId: m.refId ?? null,
    unitCost: m.unitCost ?? 0,
    note: m.note ?? null,
    userId: actor.userId,
  });
  await tx
    .update(P)
    .set({ stock: sql`${P.stock} + ${m.qty}`, updatedAt: new Date() })
    .where(and(eq(P.id, m.productId), eq(P.shopId, actor.shopId)));
}
type schema_StockKind = (typeof schema.stockMoves.$inferInsert)["kind"];

// কম স্টকের সীমা: প্রোডাক্টে দেওয়া থাকলে সেটা, না হলে দোকানের সেটিংসের ডিফল্ট (সার্ভিস বাদ)
export const lowLimitSql = sql`coalesce(${P.lowStock}, (select nullif(s.settings->>'defaultLowStock', '')::numeric from shops s where s.id = ${P.shopId}))`;
export const isLowSql = sql`(not ${P.isService} and ${P.stock} <= ${lowLimitSql})`;
export function isLow(p: { stock: number; lowStock: number | null; isService: boolean }, defaultLow?: number | null) {
  const lim = p.lowStock ?? defaultLow ?? null;
  return !p.isService && lim !== null && p.stock <= lim;
}

export async function lowStockCount(shopId: string) {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(P).where(and(eq(P.shopId, shopId), eq(P.active, true), isLowSql));
  return r?.n ?? 0;
}

export type ProductListOpts = {
  q?: string;
  categoryId?: string;
  low?: boolean;
  limit?: number;
  offset?: number;
  includeInactive?: boolean;
  /** শুধু বন্ধ করা মাল (মুছতে গিয়ে বা হাতে বন্ধ করা) */
  onlyInactive?: boolean;
  /** স্টক অনুযায়ী সাজানো: কম থেকে বেশি বা বেশি থেকে কম (সার্ভিস সবসময় শেষে) */
  sort?: StockSort;
};

export { parseStockSort, sortByStock, type StockSort } from "@/lib/stock-sort";

export async function listProducts(shopId: string, o: ProductListOpts = {}) {
  const conds = [eq(P.shopId, shopId)];
  if (o.onlyInactive) conds.push(eq(P.active, false));
  else if (!o.includeInactive) conds.push(eq(P.active, true));
  if (o.categoryId) conds.push(eq(P.categoryId, o.categoryId));
  if (o.low) conds.push(isLowSql);
  // সার্চ থাকলে বিক্রির পাতার মতো বড় সার্চ: প্রতিটা শব্দ আলাদা, কাছাকাছি বানান, বাংলা/উচ্চারণে লেখাও
  if (o.q?.trim()) {
    const all = await db
      .select({ p: P, category: schema.categories.name })
      .from(P)
      .leftJoin(schema.categories, eq(schema.categories.id, P.categoryId))
      .where(and(...conds));
    const items = all.map((r) => ({ ...r.p, category: r.category, s: r.p.searchText }));
    const found = sortByStock(broadSearch(items, o.q, 5000), o.sort);
    const off = o.offset ?? 0;
    return {
      rows: found.slice(off, off + (o.limit ?? 50)).map(({ s: _s, ...r }) => r),
      count: found.length,
    };
  }
  const where = and(...conds);
  const rows = await db
    .select({
      p: P,
      category: schema.categories.name,
    })
    .from(P)
    .leftJoin(schema.categories, eq(schema.categories.id, P.categoryId))
    .where(where)
    .orderBy(
      ...(o.sort
        ? [asc(P.isService), o.sort === "stock_asc" ? asc(P.stock) : desc(P.stock), asc(P.name)]
        : [asc(P.name)]),
    )
    .limit(o.limit ?? 50)
    .offset(o.offset ?? 0);
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(P).where(where);
  return { rows: rows.map((r) => ({ ...r.p, category: r.category })), count };
}

export async function getProduct(shopId: string, id: string) {
  const [p] = await db.select().from(P).where(and(eq(P.id, id), eq(P.shopId, shopId)));
  return p ?? null;
}

export async function stockHistory(shopId: string, productId: string, limit = 50) {
  return db
    .select()
    .from(schema.stockMoves)
    .where(and(eq(schema.stockMoves.shopId, shopId), eq(schema.stockMoves.productId, productId)))
    .orderBy(desc(schema.stockMoves.createdAt))
    .limit(limit);
}

export async function stockTotals(shopId: string) {
  const [r] = await db
    .select({
      items: sql<number>`count(*) filter (where ${P.active})::int`,
      qty: sql<number>`coalesce(sum(${P.stock}) filter (where ${P.stock} > 0), 0)::float8`,
      value: sql<number>`coalesce(sum(round(${P.stock} * ${P.avgCost})) filter (where ${P.stock} > 0), 0)::float8`,
      low: sql<number>`count(*) filter (where ${P.active} and ${isLowSql})::int`,
      off: sql<number>`count(*) filter (where not ${P.active})::int`,
    })
    .from(P)
    // বন্ধ করা মালের স্টকও স্টকের দামে ধরা হয়
    .where(and(eq(P.shopId, shopId), eq(P.isService, false)));
  return r;
}

// ---------- বাড়তি ঘর ও ক্যাটাগরি ----------

function slug(label: string) {
  const ascii = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  return ascii || `f_${Date.now().toString(36)}`;
}

export async function addField(
  actor: Actor,
  input: { label: string; type: "text" | "number" | "date" | "select"; searchable: boolean; options?: string[] },
) {
  const label = input.label.trim();
  if (!label) throw new ActionError(t("ঘরের নাম লিখুন"));
  const existing = await db.select().from(schema.productFields).where(eq(schema.productFields.shopId, actor.shopId));
  if (existing.some((f) => f.label === label && f.active)) throw new ActionError(t("এই নামে ঘর আগেই আছে"));
  let key = slug(label);
  while (existing.some((f) => f.key === key)) key = `${key}_${existing.length}`;
  await db.insert(schema.productFields).values({
    shopId: actor.shopId,
    key,
    label,
    type: input.type,
    searchable: input.searchable,
    options: input.options?.length ? input.options : null,
    sort: existing.length,
  });
}

export async function updateField(
  actor: Actor,
  id: string,
  input: { label?: string; searchable?: boolean; showInList?: boolean; active?: boolean },
) {
  const [f] = await db
    .update(schema.productFields)
    .set({
      ...(input.label !== undefined ? { label: input.label.trim() } : {}),
      ...(input.searchable !== undefined ? { searchable: input.searchable } : {}),
      ...(input.showInList !== undefined ? { showInList: input.showInList } : {}),
      ...(input.active !== undefined ? { active: input.active } : {}),
    })
    .where(and(eq(schema.productFields.id, id), eq(schema.productFields.shopId, actor.shopId)))
    .returning();
  if (!f) throw new ActionError(t("ঘর পাওয়া যায়নি"));
  if (input.searchable !== undefined || input.active !== undefined) await rebuildSearch(actor.shopId);
}

// সার্চের লেখা নতুন করে বানানো (ঘর বদলালে)
export async function rebuildSearch(shopId: string) {
  const fields = await getFields(shopId);
  const keys = fields.filter((f) => f.searchable).map((f) => f.key);
  const cats = new Map((await getCategories(shopId)).map((c) => [c.id, c.name]));
  const rows = await db.select().from(P).where(eq(P.shopId, shopId));
  for (const p of rows) {
    const text = productSearchText({
      name: p.name,
      code: p.code,
      category: p.categoryId ? cats.get(p.categoryId) : null,
      attributes: p.attributes,
      searchableKeys: keys,
    });
    if (text !== p.searchText) await db.update(P).set({ searchText: text }).where(eq(P.id, p.id));
  }
}

export async function addCategory(actor: Actor, name: string) {
  const n = name.trim();
  if (!n) throw new ActionError(t("ক্যাটাগরির নাম লিখুন"));
  const [c] = await db
    .insert(schema.categories)
    .values({ shopId: actor.shopId, name: n })
    .onConflictDoNothing()
    .returning();
  if (!c) throw new ActionError(t("এই নামে ক্যাটাগরি আগেই আছে"));
  return c;
}

export async function deleteCategory(actor: Actor, id: string) {
  await db.delete(schema.categories).where(and(eq(schema.categories.id, id), eq(schema.categories.shopId, actor.shopId)));
  await rebuildSearch(actor.shopId);
}

// ---------- Excel ইমপোর্ট ----------

export type ImportRow = {
  name: string;
  code?: string | null;
  category?: string | null;
  unit?: string | null;
  purchasePrice?: number;
  salePrice?: number;
  stock?: number;
  lowStock?: number | null;
  wholesalePrice?: number | null;
  mrp?: number | null;
  attributes?: Record<string, string>;
};

// কোড মিললে আপডেট (স্টক ছাড়া), না মিললে নতুন প্রোডাক্ট
export async function importProducts(actor: Actor, rows: ImportRow[]) {
  const result = { created: 0, updated: 0, skipped: 0, errors: [] as string[] };
  const fields = await getFields(actor.shopId);
  const keys = fields.map((f) => f.key);
  const searchable = fields.filter((f) => f.searchable).map((f) => f.key);

  await db.transaction(async (tx) => {
    // ক্যাটাগরি না থাকলে বানিয়ে নাও
    const catNames = [...new Set(rows.map((r) => r.category?.trim()).filter(Boolean) as string[])];
    if (catNames.length) {
      await tx
        .insert(schema.categories)
        .values(catNames.map((name) => ({ shopId: actor.shopId, name })))
        .onConflictDoNothing();
    }
    const cats = await tx.select().from(schema.categories).where(eq(schema.categories.shopId, actor.shopId));
    const catId = new Map(cats.map((c) => [c.name, c.id]));

    const codes = rows.map((r) => r.code?.trim()).filter(Boolean) as string[];
    const existing = codes.length
      ? await tx.select().from(P).where(and(eq(P.shopId, actor.shopId), inArray(P.code, codes)))
      : [];
    const byCode = new Map(existing.map((p) => [p.code!, p]));
    // কোড নেই এমন সারি নাম দিয়ে মেলে, যাতে আবার ইমপোর্টে একই প্রোডাক্ট দুইবার না হয়
    const nameKey = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
    const noCodeNames = [...new Set(rows.filter((r) => !r.code?.trim() && r.name?.trim()).map((r) => nameKey(r.name!)))];
    const byName = new Map<string, typeof existing[number]>();
    if (noCodeNames.length) {
      const found = await tx
        .select()
        .from(P)
        .where(and(eq(P.shopId, actor.shopId), inArray(sql`lower(regexp_replace(trim(${P.name}), '\s+', ' ', 'g'))`, noCodeNames)))
        .orderBy(desc(P.active), P.createdAt);
      for (const p of found) {
        const k = nameKey(p.name);
        if (!byName.has(k)) byName.set(k, p);
      }
    }
    const seen = new Set<string>();
    const seenName = new Set<string>();

    for (const [i, r] of rows.entries()) {
      const name = r.name?.trim();
      const code = r.code?.trim() || null;
      if (!name) {
        result.skipped++;
        continue;
      }
      if (code && seen.has(code)) {
        result.errors.push(t("সারি {0}: কোড \"{1}\" ফাইলে দুইবার আছে, দ্বিতীয়টা বাদ", i + 2, code));
        result.skipped++;
        continue;
      }
      if (code) seen.add(code);
      if (!code) {
        const k = nameKey(name);
        if (seenName.has(k)) {
          result.errors.push(t("সারি {0}: \"{1}\" ফাইলে দুইবার আছে, দ্বিতীয়টা বাদ", i + 2, name));
          result.skipped++;
          continue;
        }
        seenName.add(k);
      }
      const category = r.category?.trim() || null;
      const attributes = cleanAttrs(r.attributes, keys);
      const searchText = productSearchText({ name, code, category, attributes, searchableKeys: searchable });
      const old = code ? byCode.get(code) : byName.get(nameKey(name));
      if (old) {
        const merged = { ...old.attributes, ...attributes };
        const oldCat = cats.find((c) => c.id === old.categoryId)?.name ?? null;
        const text = productSearchText({ name, code, category: category ?? oldCat, attributes: merged, searchableKeys: searchable });
        await tx
          .update(P)
          .set({
            name,
            code: old.code ?? code,
            categoryId: category ? catId.get(category) ?? null : old.categoryId,
            unit: r.unit?.trim() || old.unit,
            purchasePrice: r.purchasePrice || old.purchasePrice,
            avgCost: old.avgCost || r.purchasePrice || 0,
            salePrice: r.salePrice || old.salePrice,
            wholesalePrice: r.wholesalePrice || old.wholesalePrice,
            mrp: r.mrp || old.mrp,
            lowStock: r.lowStock ?? old.lowStock,
            attributes: merged,
            searchText: text,
            active: true,
            updatedAt: new Date(),
          })
          .where(eq(P.id, old.id));
        result.updated++;
      } else {
        const stock = Math.max(0, r.stock ?? 0);
        const [p] = await tx
          .insert(P)
          .values({
            shopId: actor.shopId,
            name,
            code,
            categoryId: category ? catId.get(category) ?? null : null,
            unit: r.unit?.trim() || "পিস",
            purchasePrice: r.purchasePrice ?? 0,
            avgCost: r.purchasePrice ?? 0,
            salePrice: r.salePrice ?? 0,
            wholesalePrice: r.wholesalePrice || null,
            mrp: r.mrp || null,
            stock,
            lowStock: r.lowStock ?? null,
            attributes,
            searchText,
          })
          .returning({ id: P.id, avgCost: P.avgCost });
        if (stock) {
          await tx.insert(schema.stockMoves).values({
            shopId: actor.shopId,
            productId: p.id,
            qty: stock,
            kind: "opening",
            unitCost: p.avgCost,
            userId: actor.userId,
            note: "Excel ইমপোর্ট",
          });
        }
        result.created++;
      }
    }
  });
  return result;
}

// ব্রাউজারে রেখে দেওয়ার জন্য পুরো প্রোডাক্ট তালিকা (since দিলে শুধু তার পরে বদলানোগুলো, বন্ধ করাগুলোও)
export async function productCatalog(shopId: string, o: { since?: Date; showCost: boolean }) {
  const fields = await getFields(shopId);
  const keys = fields.filter((f) => f.showInList).map((f) => f.key);
  const conds = [eq(P.shopId, shopId)];
  if (o.since) conds.push(sql`${P.updatedAt} > ${o.since.toISOString()}`);
  else conds.push(eq(P.active, true));
  const rows = await db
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
      avgCost: P.avgCost,
      stock: P.stock,
      isService: P.isService,
      active: P.active,
      attributes: P.attributes,
      searchText: P.searchText,
      lowStock: P.lowStock,
      categoryId: P.categoryId,
    })
    .from(P)
    .where(and(...conds));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    code: r.code,
    unit: r.unit,
    salePrice: r.salePrice,
    wholesalePrice: r.wholesalePrice,
    mrp: r.mrp,
    discount: r.discount,
    discountPct: r.discountPct,
    purchasePrice: o.showCost ? r.avgCost : undefined,
    stock: r.stock,
    isService: r.isService,
    active: r.active,
    info: keys.map((k) => r.attributes[k]).filter(Boolean).join(" · "),
    // প্রোডাক্টের পাতায় লিখতে লিখতেই তালিকা দেখাতে
    attrs: Object.fromEntries(keys.filter((k) => r.attributes[k]).map((k) => [k, r.attributes[k]])),
    lowStock: r.lowStock,
    categoryId: r.categoryId,
    s: r.searchText,
  }));
}

// ইমপোর্টের আগে দেখানো: ফাইলের কতগুলো প্রোডাক্ট আগে থেকেই আছে (কোড, কোড না থাকলে নাম দিয়ে)
export async function previewProductImport(shopId: string, rows: { name?: string; code?: string | null }[]) {
  const codes = [...new Set(rows.map((r) => r.code?.trim()).filter(Boolean) as string[])];
  const names = [...new Set(rows.filter((r) => !r.code?.trim() && r.name?.trim()).map((r) => r.name!.trim().toLowerCase().replace(/\s+/g, " ")))];
  const [byCode, byName] = await Promise.all([
    codes.length ? db.select({ code: P.code }).from(P).where(and(eq(P.shopId, shopId), inArray(P.code, codes))) : [],
    names.length
      ? db.select({ name: sql<string>`lower(regexp_replace(trim(${P.name}), '\s+', ' ', 'g'))` }).from(P).where(and(eq(P.shopId, shopId), inArray(sql`lower(regexp_replace(trim(${P.name}), '\s+', ' ', 'g'))`, names)))
      : [],
  ]);
  return { existing: new Set(byCode.map((r) => r.code)).size + new Set(byName.map((r) => r.name)).size };
}

// স্টক হাতে বদলানো আর দাম বদল কার্যকলাপের লগে
export async function adjustStock(actor: Actor, id: string, newStock: number, note: string) {
  const [before] = await db.select({ stock: P.stock, name: P.name }).from(P).where(and(eq(P.id, id), eq(P.shopId, actor.shopId)));
  const r = await adjustStockInner(actor, id, newStock, note);
  if (before && before.stock !== newStock) await logActivity(actor, "stock_adjust", `${before.name}: স্টক ${before.stock} থেকে ${newStock}${note ? ` (${note})` : ""}`, id);
  return r;
}

export async function updateProduct(actor: Actor, id: string, input: ProductInput) {
  const [old] = await db.select({ name: P.name, salePrice: P.salePrice, purchasePrice: P.purchasePrice }).from(P).where(and(eq(P.id, id), eq(P.shopId, actor.shopId)));
  const p = await updateProductInner(actor, id, input);
  if (old) {
    const parts: string[] = [];
    if (p.salePrice !== old.salePrice) parts.push(`বিক্রি দাম ${(old.salePrice / 100).toFixed(2)} থেকে ${(p.salePrice / 100).toFixed(2)}`);
    if (p.purchasePrice !== old.purchasePrice) parts.push(`কেনা দাম ${(old.purchasePrice / 100).toFixed(2)} থেকে ${(p.purchasePrice / 100).toFixed(2)}`);
    if (parts.length) await logActivity(actor, "price_change", `${p.name}: ${parts.join(", ")}`, id);
  }
  return p;
}
