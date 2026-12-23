import { and, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { buildModelGroups, DEFAULT_MODEL_GROUPS, hasBangla, productWords, rankProducts, toLatinWords } from "@/lib/bn-match";
import { norm } from "@/lib/search-text";
import type { ShopSettings } from "@/db/schema";
import type { Actor } from "./types";

const P = schema.products;
const A = schema.productAliases;

// দোকানের মডেলের দল: নিজে লিখলে সেটা, না হলে বাইক পার্টসের দোকানে ডিফল্ট
export function modelGroupLines(shop: { businessType: string; settings: ShopSettings }): string[] {
  if (shop.settings.modelGroups) return shop.settings.modelGroups;
  return shop.businessType === "bike_parts" ? DEFAULT_MODEL_GROUPS : [];
}

export function aliasKey(text: string): string {
  return norm(text).replace(/[:.।]+/g, "").replace(/\s+/g, " ").trim().slice(0, 120);
}

const cols = {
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
};
type Row = { id: string; name: string; code: string | null; attributes: Record<string, string> | null } & Record<string, unknown>;

// একবারে দোকানের সব চালু প্রোডাক্ট আর মালিকের মেলানো নাম নিয়ে মেলানোর যন্ত্র
export async function shopMatcher(shopId: string) {
  const [shop] = await db.select({ businessType: schema.shops.businessType, settings: schema.shops.settings }).from(schema.shops).where(eq(schema.shops.id, shopId));
  const SI = schema.saleItems;
  const [rows, aliases, sold] = await Promise.all([
    db.select(cols).from(P).where(and(eq(P.shopId, shopId), eq(P.active, true))),
    db.select({ alias: A.alias, productId: A.productId, uses: A.uses }).from(A).where(eq(A.shopId, shopId)),
    // কোনটা কতবার বিক্রি হয়েছে: কাছাকাছি মিললে বেশি চলা মাল আগে
    db
      .select({ productId: SI.productId, n: sql<number>`count(*)::int` })
      .from(SI)
      .where(and(eq(SI.shopId, shopId), sql`${SI.productId} is not null`))
      .groupBy(SI.productId),
  ]);
  const soldCount = new Map(sold.map((x) => [x.productId as string, Number(x.n)]));
  const groups = buildModelGroups(shop ? modelGroupLines(shop) : DEFAULT_MODEL_GROUPS);
  const aliasOf = new Map<string, string[]>();
  const exact = new Map<string, string>();
  for (const a of aliases.sort((x, y) => x.uses - y.uses)) {
    exact.set(a.alias, a.productId);
    aliasOf.set(a.productId, [...(aliasOf.get(a.productId) ?? []), a.alias]);
  }
  const byId = new Map(rows.map((r) => [r.id, r as Row]));
  const words = new Map(
    rows.map((r) => [r.id, productWords(r.name, [r.code ?? "", ...Object.values((r.attributes as Record<string, string>) ?? {}), ...(aliasOf.get(r.id) ?? [])])]),
  );
  return {
    count: rows.length,
    // সবচেয়ে কাছের প্রোডাক্টগুলো, নম্বরসহ; আগে মালিক মিলিয়ে থাকলে সেটা সবার আগে
    rank(text: string, en?: string, limit = 6) {
      const out: { row: Row; score: number; via: "alias" | "match" }[] = [];
      const hit = exact.get(aliasKey(text)) ?? (en ? exact.get(aliasKey(en)) : undefined);
      const hr = hit ? byId.get(hit) : undefined;
      if (hr) out.push({ row: hr, score: 1, via: "alias" });
      const found = rankProducts(text, rows as Row[], (r) => words.get(r.id)!, { groups, limit: limit + 4, extraQuery: en });
      // প্রায় সমান মিললে স্টক থাকা আর বেশি বিক্রি হওয়া মাল আগে (দেখানো শতাংশ বদলায় না)
      const boost = (r: Row) => (r.isService || (r.stock as number) > 0 ? 0.03 : 0) + 0.02 * Math.min(1, (soldCount.get(r.id) ?? 0) / 20);
      found.sort((a, b) => b.score + boost(b.item) - (a.score + boost(a.item)));
      for (const s of found) {
        if (s.item.id !== hr?.id) out.push({ row: s.item, score: s.score, via: "match" });
      }
      return out.slice(0, limit);
    },
    // AI-কে দেওয়ার জন্য মালিকের শেখানো লেখা → প্রোডাক্ট (বেশি ব্যবহৃত আগে)
    hints(max = 40): { text: string; name: string }[] {
      return [...aliases]
        .sort((x, y) => y.uses - x.uses)
        .map((a) => ({ text: a.alias, name: byId.get(a.productId)?.name ?? "" }))
        .filter((h) => h.name && hasBangla(h.text))
        .slice(0, max);
    },
  };
}

// বাংলায় লেখা সার্চ (যেমন "ব্রেক প্যাড") ইংরেজি নামের প্রোডাক্টে
export async function fuzzyProductSearch(shopId: string, q: string, limit = 12) {
  if (!hasBangla(q) || !toLatinWords(q).length) return [];
  const m = await shopMatcher(shopId);
  return m.rank(q, undefined, limit).filter((x) => x.score >= 0.6).map((x) => x.row);
}

// মালিক যে লেখাকে যে প্রোডাক্টের সাথে মিলিয়েছে, পরেরবারের জন্য মনে রাখা
export async function saveAliases(actor: Actor, pairs: { text: string; productId: string }[]) {
  const clean = pairs
    .map((p) => ({ alias: aliasKey(String(p.text ?? "")), productId: String(p.productId ?? "") }))
    .filter((p) => p.alias.length >= 2 && /^[0-9a-f-]{36}$/.test(p.productId))
    .slice(0, 100);
  if (!clean.length) return { saved: 0 };
  const ok = await db
    .select({ id: P.id, name: P.name })
    .from(P)
    .where(and(eq(P.shopId, actor.shopId), inArray(P.id, [...new Set(clean.map((c) => c.productId))])));
  const names = new Map(ok.map((o) => [o.id, aliasKey(o.name)]));
  // প্রোডাক্টের নিজের নামই হলে আলাদা করে রাখার দরকার নেই; একই লেখা দুইবার থাকলে শেষেরটা
  const uniq = new Map<string, string>();
  for (const c of clean) if (names.has(c.productId) && names.get(c.productId) !== c.alias) uniq.set(c.alias, c.productId);
  if (!uniq.size) return { saved: 0 };
  await db
    .insert(A)
    .values([...uniq].map(([alias, productId]) => ({ shopId: actor.shopId, alias, productId })))
    .onConflictDoUpdate({
      target: [A.shopId, A.alias],
      set: { productId: sql`excluded.product_id`, uses: sql`case when ${A.productId} = excluded.product_id then ${A.uses} + 1 else 1 end`, updatedAt: new Date() },
    });
  return { saved: uniq.size };
}
