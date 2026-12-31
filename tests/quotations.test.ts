import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { createProduct, getProduct, listProducts, lowStockCount, stockTotals, updateProduct } from "@/server/products";
import { createSale } from "@/server/sales";
import { cancelQuotation, createQuotation, getQuotation, listQuotations } from "@/server/quotations";
import { updateShop } from "@/server/settings";
import { newShop } from "./helpers";

test("কোটেশন: স্টক আর ক্যাশ বদলায় না, একই key দুইবার এলে একটাই, বিক্রিতে নিলে converted", async () => {
  const { actor } = await newShop();
  const p = await createProduct(actor, { name: "চেইন কিট", salePrice: 150000, purchasePrice: 110000, openingStock: 5 });
  const key = randomUUID();
  const input = { clientKey: key, items: [{ productId: p.id, qty: 2, price: 145000, discount: 5000 }], discount: 10000, validUntil: "2099-01-01" };
  const a = await createQuotation(actor, input);
  const b = await createQuotation(actor, input);
  assert.equal(b.duplicate, true);
  assert.equal(a.quotation.id, b.quotation.id);
  assert.equal(a.quotation.subtotal, 285000);
  assert.equal(a.quotation.total, 275000);
  assert.equal(a.quotation.quoteNo, 1);
  assert.equal((await getProduct(actor.shopId, p.id))!.stock, 5);
  const cash = await db.select().from(schema.cashEntries).where(eq(schema.cashEntries.shopId, actor.shopId));
  assert.equal(cash.length, 0);

  const q = await getQuotation(actor.shopId, a.quotation.id);
  assert.equal(q!.items.length, 1);
  assert.equal(q!.items[0].item.total, 285000);

  const s = await createSale(actor, {
    clientKey: randomUUID(),
    items: [{ productId: p.id, qty: 2, price: 145000, discount: 5000 }],
    discount: 10000,
    payments: [{ method: "cash", amount: 275000 }],
    quotationId: a.quotation.id,
  });
  const after = await getQuotation(actor.shopId, a.quotation.id);
  assert.equal(after!.quotation.status, "converted");
  assert.equal(after!.quotation.saleId, s.sale.id);
  await assert.rejects(cancelQuotation(actor, a.quotation.id));

  const c = await createQuotation(actor, { clientKey: randomUUID(), items: [{ productId: p.id, qty: 1, price: 150000 }] });
  assert.equal(c.quotation.quoteNo, 2);
  await cancelQuotation(actor, c.quotation.id);
  assert.equal((await listQuotations(actor.shopId, { status: "cancelled" })).count, 1);
  assert.equal((await listQuotations(actor.shopId, { q: "#2" })).count, 1);
});

test("কোটেশন: অন্য দোকানের প্রোডাক্ট বা আগের মেয়াদ চলে না", async () => {
  const one = await newShop();
  const two = await newShop();
  const p = await createProduct(one.actor, { name: "ব্রেক প্যাড", salePrice: 50000 });
  await assert.rejects(createQuotation(two.actor, { clientKey: randomUUID(), items: [{ productId: p.id, qty: 1, price: 50000 }] }));
  await assert.rejects(createQuotation(one.actor, { clientKey: randomUUID(), date: "2026-12-20", validUntil: "2026-12-01", items: [{ productId: p.id, qty: 1, price: 50000 }] }));
});

test("পাইকারি দাম আর MRP সেভ হয়, খালি দিলে মুছে যায়", async () => {
  const { actor } = await newShop();
  const p = await createProduct(actor, { name: "অয়েল", salePrice: 80000, wholesalePrice: 72000, mrp: 85000 });
  assert.equal(p.wholesalePrice, 72000);
  assert.equal(p.mrp, 85000);
  const u = await updateProduct(actor, p.id, { name: "অয়েল", salePrice: 80000, wholesalePrice: null, mrp: 86000 });
  assert.equal(u.wholesalePrice, null);
  assert.equal(u.mrp, 86000);
  await assert.rejects(createProduct(actor, { name: "ভুল", wholesalePrice: -1 }));
});

test("কম স্টক: প্রোডাক্টের সীমা না থাকলে দোকানের ডিফল্ট, সার্ভিস বাদ", async () => {
  const { actor, shop } = await newShop();
  await createProduct(actor, { name: "এক", openingStock: 2 });
  await createProduct(actor, { name: "দুই", openingStock: 10 });
  await createProduct(actor, { name: "তিন", openingStock: 10, lowStock: 12 });
  await createProduct(actor, { name: "সার্ভিস", isService: true });
  assert.equal(await lowStockCount(actor.shopId), 1);
  await updateShop(actor, { name: shop.name, settings: { defaultLowStock: 5 } });
  assert.equal(await lowStockCount(actor.shopId), 2);
  assert.equal((await stockTotals(actor.shopId)).low, 2);
  const list = await listProducts(actor.shopId, { low: true });
  assert.deepEqual(list.rows.map((r) => r.name).sort(), ["এক", "তিন"].sort());
  await updateShop(actor, { name: shop.name, settings: { defaultLowStock: null } });
  assert.equal(await lowStockCount(actor.shopId), 1);
});
