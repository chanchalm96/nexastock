import { t as tr } from "@/lib/i18n";
import { and, eq, inArray } from "drizzle-orm";
import { schema, type Tx } from "@/db";
import { ActionError } from "./errors";

// কেনা দামের (গড়) চেয়ে কমে বিক্রি: দোকান চালু না করলে আটকায়। শুধু ছাড়ের আগের দাম দেখা হয় (চানচলের নিয়ম):
// কম দিতে হলে ছাড় হিসেবে দেবে, আর সেই ক্ষতি লাভ থেকে কাটে (লাভ = বিলের মোট - কেনা দাম, মাইনাসও হতে পারে)।
export async function checkBelowCost(tx: Tx, shopId: string, items: { productId: string; qty: number; price: number; discount?: number }[]) {
  const [shop] = await tx.select({ settings: schema.shops.settings }).from(schema.shops).where(eq(schema.shops.id, shopId));
  if (shop?.settings?.allowBelowCost) return;
  const ids = [...new Set(items.map((i) => i.productId))];
  if (!ids.length) return;
  const rows = await tx
    .select({ id: schema.products.id, name: schema.products.name, avgCost: schema.products.avgCost, isService: schema.products.isService })
    .from(schema.products)
    .where(and(eq(schema.products.shopId, shopId), inArray(schema.products.id, ids)));
  const byId = new Map(rows.map((r) => [r.id, r]));
  const low = items
    .filter((i) => {
      const p = byId.get(i.productId);
      if (!p || p.isService || !(p.avgCost > 0) || !(i.qty > 0)) return false;
      return i.price < p.avgCost;
    })
    .map((i) => byId.get(i.productId)!.name);
  if (low.length) throw new ActionError(tr("কেনা দামের চেয়ে কমে বিক্রি করা যাবে না: {0}", [...new Set(low)].slice(0, 5).join(", ")));
}


// স্টকের চেয়ে বেশি বিক্রি: মালিক সেটিংসে চালু করলে আটকায় (ডিফল্ট শুধু সতর্কতা, স্টক মাইনাসে যায়)।
// stocks = এই ট্রানজেকশনে লক করা প্রোডাক্টের এখনকার স্টক।
export async function checkNoStock(
  tx: Tx,
  shopId: string,
  items: { productId: string; qty: number }[],
  prods: Map<string, { name: string; stock: number; isService: boolean }>,
) {
  const [shop] = await tx.select({ settings: schema.shops.settings }).from(schema.shops).where(eq(schema.shops.id, shopId));
  if (!shop?.settings?.blockNoStock) return;
  const want = new Map<string, number>();
  for (const i of items) want.set(i.productId, (want.get(i.productId) ?? 0) + i.qty);
  const low = [...want].filter(([id, q]) => {
    const p = prods.get(id);
    return p && !p.isService && q > p.stock;
  }).map(([id]) => prods.get(id)!.name);
  if (low.length) throw new ActionError(tr("স্টকে নেই বা কম আছে: {0}", low.slice(0, 5).join(", ")));
}
