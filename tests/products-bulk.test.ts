import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createProduct, getProduct, listProducts, stockTotals, addCategory, addField } from "@/server/products";
import { bulkActive, bulkDelete, bulkPrice, bulkSetCategory, bulkSetField, newSalePrice, previewBulkPrice } from "@/server/products-bulk";
import { createSale, getSale } from "@/server/sales";
import { newShop } from "./helpers";

test("দাম বদল: শতাংশ ও টাকা, শূন্যের নিচে নয়; গড় কেনা দাম আর পুরোনো বিল বদলায় না", async () => {
  assert.equal(newSalePrice(15000, { mode: "pct", dir: 1, value: 1000 }), 16500);
  assert.equal(newSalePrice(15000, { mode: "amt", dir: -1, value: 5000 }), 10000);
  assert.equal(newSalePrice(3000, { mode: "amt", dir: -1, value: 5000 }), 0);
  const { actor } = await newShop();
  const a = await createProduct(actor, { name: "চেইন", purchasePrice: 10000, salePrice: 15000, openingStock: 10 });
  const b = await createProduct(actor, { name: "প্লাগ", purchasePrice: 20000, salePrice: 21000, openingStock: 5 });
  const { sale } = await createSale(actor, { clientKey: randomUUID(), items: [{ productId: a.id, qty: 1, price: 15000 }], payments: [{ method: "cash", amount: 15000 }] });
  const before = await getSale(actor.shopId, sale.id);
  const pv = await previewBulkPrice(actor.shopId, [a.id, b.id], { mode: "pct", dir: -1, value: 1000 });
  assert.equal(pv.changed, 2);
  assert.equal(pv.belowCost, 1); // প্লাগ ২১০ থেকে ১৮৯, কেনা ২০০
  await bulkPrice(actor, [a.id, b.id], { mode: "pct", dir: -1, value: 1000 });
  const pa = (await getProduct(actor.shopId, a.id))!;
  assert.equal(pa.salePrice, 13500);
  assert.equal(pa.avgCost, 10000);
  assert.equal(pa.stock, 9);
  const after = await getSale(actor.shopId, sale.id);
  assert.deepEqual(after?.items.map((i) => [i.price, i.unitCost]), before?.items.map((i) => [i.price, i.unitCost]));
});

test("ক্যাটাগরি আর ব্র্যান্ড বদল সার্চে ধরে", async () => {
  const { actor } = await newShop();
  const a = await createProduct(actor, { name: "টায়ার ৩.০০-১৭", salePrice: 100000 });
  const cat = await addCategory(actor, "Tyre");
  await addField(actor, { label: "ব্র্যান্ড", type: "text", searchable: true }).catch(() => {});
  await bulkSetCategory(actor, [a.id], cat.id);
  const fields = await import("@/server/products").then((m) => m.getFields(actor.shopId));
  const brand = fields.find((f) => f.label === "ব্র্যান্ড")!;
  await bulkSetField(actor, [a.id], brand.key, "Apollo");
  const p = (await getProduct(actor.shopId, a.id))!;
  assert.equal(p.categoryId, cat.id);
  assert.equal(p.attributes[brand.key], "Apollo");
  assert.equal((await listProducts(actor.shopId, { q: "apollo" })).count, 1);
});

test("মোছা: লেনদেন ছাড়া মাল মোছে, হিসাব থাকা মাল বন্ধ হয়; বিল, স্টকের দাম ঠিক থাকে, আবার চালু করা যায়", async () => {
  const { actor } = await newShop();
  const sold = await createProduct(actor, { name: "বিক্রি হওয়া", purchasePrice: 10000, salePrice: 15000, openingStock: 4 });
  const stocked = await createProduct(actor, { name: "শুধু স্টক", purchasePrice: 5000, salePrice: 8000, openingStock: 2 });
  const fresh = await createProduct(actor, { name: "নতুন খালি", salePrice: 1000 });
  const { sale } = await createSale(actor, { clientKey: randomUUID(), items: [{ productId: sold.id, qty: 1, price: 15000 }], payments: [{ method: "cash", amount: 15000 }] });
  const valueBefore = (await stockTotals(actor.shopId)).value;

  const r = await bulkDelete(actor, [sold.id, stocked.id, fresh.id]);
  assert.deepEqual(r, { deleted: 1, archived: 2 });
  assert.ok(!(await getProduct(actor.shopId, fresh.id)));
  const s1 = (await getProduct(actor.shopId, sold.id))!;
  assert.equal(s1.active, false);
  assert.equal(s1.stock, 3);
  // পুরোনো বিলে নাম আর দাম আছে
  const bill = await getSale(actor.shopId, sale.id);
  assert.equal(bill?.items[0].productId, sold.id);
  // তালিকা থেকে সরে, স্টকের দাম একই থাকে
  assert.equal((await listProducts(actor.shopId)).count, 0);
  assert.equal((await listProducts(actor.shopId, { onlyInactive: true })).count, 2);
  const t2 = await stockTotals(actor.shopId);
  assert.equal(t2.value, valueBefore);
  assert.equal(t2.off, 2);
  // আবার চালু
  await bulkActive(actor, [sold.id, stocked.id], true);
  assert.equal((await listProducts(actor.shopId)).count, 2);
});

test("অন্য দোকানের প্রোডাক্টে হাত পড়ে না", async () => {
  const one = await newShop();
  const two = await newShop();
  const p = await createProduct(two.actor, { name: "অন্যের", salePrice: 5000 });
  const r = await bulkDelete(one.actor, [p.id]);
  assert.deepEqual(r, { deleted: 0, archived: 0 });
  await bulkPrice(one.actor, [p.id], { mode: "amt", dir: 1, value: 1000 });
  assert.equal((await getProduct(two.actor.shopId, p.id))!.salePrice, 5000);
});
