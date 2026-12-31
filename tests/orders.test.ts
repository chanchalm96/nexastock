import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createProduct, getProduct } from "@/server/products";
import { createParty, getParty } from "@/server/parties";
import { createSale, voidSale } from "@/server/sales";
import { createPurchase, voidPurchase } from "@/server/purchases";
import { cancelOrder, createOrder, getOrder, pendingOrderQty } from "@/server/orders";
import { newShop } from "./helpers";
import { reportTable } from "@/server/report-tables";
import { todayDhaka } from "@/lib/format";

test("সেলস অর্ডার: অগ্রিম, আংশিক বিক্রি, অগ্রিম কাটা, বাতিলে ফেরত", async () => {
  const { actor } = await newShop();
  const p = await createProduct(actor, { name: "ব্রেক প্যাড", salePrice: 50000, purchasePrice: 30000, openingStock: 20 });
  const c = await createParty(actor, { type: "customer", name: "করিম" });
  await assert.rejects(createOrder(actor, { kind: "sale", clientKey: randomUUID(), items: [{ productId: p.id, qty: 10, price: 50000 }], advance: 50000 }), /কাস্টমার/);
  const { order } = await createOrder(actor, { kind: "sale", clientKey: randomUUID(), partyId: c.id, items: [{ productId: p.id, qty: 10, price: 50000 }], advance: 100000 });
  assert.equal(order.total, 500000);
  assert.equal((await getParty(actor.shopId, c.id))!.balance, -100000); // আমরা মাল দেব
  assert.equal((await getProduct(actor.shopId, p.id))!.stock, 20); // অর্ডারে স্টক বদলায় না
  assert.equal((await pendingOrderQty(actor.shopId)).get(p.id)!.reserved, 10);

  // ৪টা দিলাম, পুরো ২০০০ অগ্রিম থেকে কাটা
  const s1 = await createSale(actor, { clientKey: randomUUID(), partyId: c.id, salesOrderId: order.id, items: [{ productId: p.id, qty: 4, price: 50000 }], payments: [{ method: "advance", amount: 100000 }, { method: "cash", amount: 100000 }] });
  assert.equal(s1.sale.advanceUsed, 100000);
  assert.equal(s1.sale.due, 0);
  let o = await getOrder(actor.shopId, order.id);
  assert.equal(o!.order.status, "partial");
  assert.equal(o!.items[0].item.doneQty, 4);
  assert.equal(o!.advanceLeft, 0);
  assert.equal((await getParty(actor.shopId, c.id))!.balance, 0);
  assert.equal((await pendingOrderQty(actor.shopId)).get(p.id)!.reserved, 6);
  // অগ্রিম শেষ, আবার কাটা যায় না
  await assert.rejects(createSale(actor, { clientKey: randomUUID(), partyId: c.id, salesOrderId: order.id, items: [{ productId: p.id, qty: 1, price: 50000 }], payments: [{ method: "advance", amount: 1000 }] }), /অগ্রিম/);
  // বিক্রি বাতিল করলে অর্ডার আবার খোলা, অগ্রিম আবার জমায়
  await voidSale(actor, s1.sale.id);
  o = await getOrder(actor.shopId, order.id);
  assert.equal(o!.order.status, "open");
  assert.equal(o!.advanceLeft, 100000);
  assert.equal((await getParty(actor.shopId, c.id))!.balance, -100000);
  // বাকি ১০টা একসাথে, অগ্রিম কেটে বাকিটা বাকিতে
  const s2 = await createSale(actor, { clientKey: randomUUID(), partyId: c.id, salesOrderId: order.id, items: [{ productId: p.id, qty: 10, price: 50000 }], payments: [{ method: "advance", amount: 100000 }] });
  assert.equal(s2.sale.due, 400000);
  o = await getOrder(actor.shopId, order.id);
  assert.equal(o!.order.status, "done");
  assert.equal((await getParty(actor.shopId, c.id))!.balance, 400000);
  await assert.rejects(cancelOrder(actor, order.id), /বাতিল করা যায় না/);

  // আরেকটা অর্ডার বাতিল, অগ্রিম ফেরত
  const { order: o2 } = await createOrder(actor, { kind: "sale", clientKey: randomUUID(), partyId: c.id, items: [{ productId: p.id, qty: 2, price: 50000 }], advance: 30000, advanceMethod: "bkash" });
  const r = await cancelOrder(actor, o2.id, { method: "bkash" });
  assert.equal(r.refunded, 30000);
  assert.equal((await getParty(actor.shopId, c.id))!.balance, 400000);
  // অন্য দোকান অর্ডার দেখতে পায় না
  const other = await newShop();
  assert.equal(await getOrder(other.actor.shopId, order.id), null);
});

test("পারচেজ অর্ডার: সাপ্লায়ারকে অগ্রিম, মাল এলে কেনা, কম এলে পার্থক্য", async () => {
  const { actor } = await newShop();
  const p = await createProduct(actor, { name: "টায়ার", salePrice: 300000, purchasePrice: 200000 });
  const sup = await createParty(actor, { type: "supplier", name: "টায়ার হাউস" });
  const { order } = await createOrder(actor, { kind: "purchase", clientKey: randomUUID(), partyId: sup.id, items: [{ productId: p.id, qty: 20, price: 200000 }], advance: 1000000 });
  assert.equal((await getParty(actor.shopId, sup.id))!.balance, 1000000); // ওরা আমাদের মাল দেবে
  assert.equal((await pendingOrderQty(actor.shopId)).get(p.id)!.incoming, 20);
  const pur = await createPurchase(actor, { clientKey: randomUUID(), partyId: sup.id, purchaseOrderId: order.id, items: [{ productId: p.id, qty: 15, price: 200000 }], payments: [{ method: "advance", amount: 1000000 }, { method: "cash", amount: 1000000 }] });
  assert.equal(pur.due, 1000000);
  assert.equal(pur.advanceUsed, 1000000);
  assert.equal((await getParty(actor.shopId, sup.id))!.balance, -1000000);
  let o = await getOrder(actor.shopId, order.id);
  assert.equal(o!.order.status, "partial");
  assert.equal(o!.items[0].item.doneQty, 15);
  const today = todayDhaka();
  const diff = await reportTable(actor.shopId, "purchase_order_diff", today, today);
  assert.equal(diff.rows.length, 1);
  assert.equal(diff.rows[0].cells[5], 5);
  assert.equal(diff.total![6], 1000000);
  const po = await reportTable(actor.shopId, "purchase_orders", today, today);
  assert.equal(po.total![5], 4000000);
  assert.equal(po.total![6], 3000000);
  await voidPurchase(actor, pur.id);
  o = await getOrder(actor.shopId, order.id);
  assert.equal(o!.order.status, "open");
  assert.equal((await getParty(actor.shopId, sup.id))!.balance, 1000000);
});

test("কেনা দামের চেয়ে কমে বিক্রি আটকায়, মালিক অনুমতি দিলে চলে", async () => {
  const { createProduct } = await import("@/server/products");
  const { createSale } = await import("@/server/sales");
  const { updateShop } = await import("@/server/settings");
  const { db, schema } = await import("@/db");
  const { eq } = await import("drizzle-orm");
  const { randomUUID } = await import("node:crypto");
  const { actor } = await newShop();
  const p = await createProduct(actor, { name: "Clutch Plate FZ", salePrice: 50000, openingStock: 5 });
  await db.update(schema.products).set({ avgCost: 45000 }).where(eq(schema.products.id, p.id));
  const sale = (price: number, discount = 0) =>
    createSale(actor, { clientKey: randomUUID(), items: [{ productId: p.id, qty: 2, price, discount }], payments: [{ method: "cash", amount: 2 * price - discount }] });
  await assert.rejects(sale(40000), /কেনা দামের চেয়ে কমে/);
  const disc = await sale(50000, 20000); // ছাড় দিয়ে কম দেওয়া চলে; ক্ষতি লাভ থেকে কাটে
  const row = disc.sale;
  assert.equal(row.total - row.deliveryFee - row.costTotal, 80000 - 90000); // লাভ মাইনাস ১০০ টাকা
  await sale(46000);
  const [shop] = await db.select().from(schema.shops).where(eq(schema.shops.id, actor.shopId));
  await updateShop(actor, { name: shop.name, settings: { allowBelowCost: true } });
  await sale(40000);
});

test("স্টকে না থাকলে: ডিফল্টে বিক্রি হয় (মাইনাস), মালিক চালু করলে আটকায়", async () => {
  const { createProduct, getProduct } = await import("@/server/products");
  const { createSale } = await import("@/server/sales");
  const { updateShop } = await import("@/server/settings");
  const { db, schema } = await import("@/db");
  const { eq } = await import("drizzle-orm");
  const { randomUUID } = await import("node:crypto");
  const { actor } = await newShop();
  const p = await createProduct(actor, { name: "FZ Oil Seal", salePrice: 45000, purchasePrice: 30000, openingStock: 1 });
  const sale = (qty: number) =>
    createSale(actor, { clientKey: randomUUID(), items: [{ productId: p.id, qty, price: 45000 }], payments: [{ method: "cash", amount: qty * 45000 }] });
  await sale(2); // ডিফল্ট: চলে
  assert.equal((await getProduct(actor.shopId, p.id))!.stock, -1);
  const [shop] = await db.select().from(schema.shops).where(eq(schema.shops.id, actor.shopId));
  await updateShop(actor, { name: shop.name, settings: { blockNoStock: true } });
  await assert.rejects(sale(1), /স্টকে নেই বা কম/);
});
