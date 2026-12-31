import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createProduct, getProduct } from "@/server/products";
import { createParty, getParty } from "@/server/parties";
import { createPurchase, editPurchase, getPurchase, voidPurchase } from "@/server/purchases";
import { createSale } from "@/server/sales";
import { adjustCash, balances } from "@/server/cash";
import { newShop } from "./helpers";

async function setup() {
  const { actor } = await newShop();
  const a = await createProduct(actor, { name: "চেইন", purchasePrice: 10000, salePrice: 15000, openingStock: 10 });
  const b = await createProduct(actor, { name: "প্লাগ", purchasePrice: 20000, salePrice: 30000, openingStock: 0 });
  const sup = await createParty(actor, { type: "supplier", name: "চেইন হাউস" });
  const sup2 = await createParty(actor, { type: "supplier", name: "অন্য দোকান" });
  await adjustCash(actor, { direction: "in", amount: 500000 });
  return { actor, a, b, sup, sup2 };
}

test("কেনা এডিট: পরিমাণ আর দাম বদলালে স্টক, গড় দাম, টাকা আর দেনা নতুন কেনার মতো", async () => {
  const { actor, a, b, sup } = await setup();
  const pur = await createPurchase(actor, {
    clientKey: randomUUID(),
    partyId: sup.id,
    items: [{ productId: a.id, qty: 10, price: 12000 }],
    payments: [{ method: "cash", amount: 50000 }],
  });
  assert.equal((await getProduct(actor.shopId, a.id))!.avgCost, 11000);

  // ১০টা ১২০ থেকে ৫টা ১৪০ আর নতুন মাল প্লাগ, টাকা ক্যাশে ৩০০ + বিকাশে ২০০
  await editPurchase(actor, pur.id, {
    partyId: sup.id,
    items: [
      { productId: a.id, qty: 5, price: 14000 },
      { productId: b.id, qty: 2, price: 20000 },
    ],
    payments: [{ method: "cash", amount: 30000 }, { method: "bkash", amount: 20000 }],
  });
  const pa = (await getProduct(actor.shopId, a.id))!;
  assert.equal(pa.stock, 15);
  assert.equal(pa.avgCost, Math.round((10 * 10000 + 5 * 14000) / 15)); // আগের কেনা যেন হয়ইনি
  const pb = (await getProduct(actor.shopId, b.id))!;
  assert.equal(pb.stock, 2);
  assert.equal(pb.avgCost, 20000);
  // মোট ৭০০+৪০০ = ১,১০০, দেওয়া ৫০০, দেনা ৬০০
  const after = (await getPurchase(actor.shopId, pur.id))!;
  assert.equal(after.pur.total, 110000);
  assert.equal(after.pur.due, 60000);
  assert.equal(after.pur.billNo, pur.billNo);
  assert.deepEqual(after.payments.map((p) => [p.method, p.amount]).sort(), [["bkash", 20000], ["cash", 30000]]);
  assert.equal((await getParty(actor.shopId, sup.id))!.balance, -60000);
  const bal = await balances(actor.shopId);
  assert.equal(bal.cash, 500000 - 30000);

  // এডিটের পর বাতিল: সব শুরুর মতো
  await voidPurchase(actor, pur.id);
  const v = (await getProduct(actor.shopId, a.id))!;
  assert.equal(v.stock, 10);
  assert.equal(v.avgCost, 10000);
  assert.equal((await getProduct(actor.shopId, b.id))!.stock, 0);
  assert.equal((await getParty(actor.shopId, sup.id))!.balance, 0);
  assert.equal((await balances(actor.shopId)).cash, 500000);
  await assert.rejects(editPurchase(actor, pur.id, { partyId: sup.id, items: [{ productId: a.id, qty: 1, price: 1 }], payments: [] }), /বাতিল/);
});

test("কেনা এডিট: শুধু মেমো বা টাকা বদলালে স্টক আর গড় দামে হাত পড়ে না; সাপ্লায়ার বদলানো যায়", async () => {
  const { actor, a, sup, sup2 } = await setup();
  const pur = await createPurchase(actor, {
    clientKey: randomUUID(),
    partyId: sup.id,
    items: [{ productId: a.id, qty: 3, price: 12345 }],
    payments: [],
  });
  const before = (await getProduct(actor.shopId, a.id))!;
  await editPurchase(actor, pur.id, { partyId: sup2.id, supplierBillNo: "M-9", items: [{ productId: a.id, qty: 3, price: 12345 }], payments: [{ method: "cash", amount: 10000 }] });
  const p = (await getProduct(actor.shopId, a.id))!;
  assert.equal(p.stock, before.stock);
  assert.equal(p.avgCost, before.avgCost);
  assert.equal((await getParty(actor.shopId, sup.id))!.balance, 0);
  assert.equal((await getParty(actor.shopId, sup2.id))!.balance, -(37035 - 10000));
  const g = (await getPurchase(actor.shopId, pur.id))!;
  assert.equal(g.pur.supplierBillNo, "M-9");
  // দুইবার এডিট করলেও টাকা ঠিক থাকে
  await editPurchase(actor, pur.id, { partyId: sup2.id, items: [{ productId: a.id, qty: 3, price: 12345 }], payments: [{ method: "cash", amount: 37035 }] });
  assert.equal((await getParty(actor.shopId, sup2.id))!.balance, 0);
  assert.equal((await balances(actor.shopId)).cash, 500000 - 37035);
});

test("কেনা এডিট: মাঝে বিক্রি হলে আগের বিলের লাভ বদলায় না", async () => {
  const { actor, a, sup } = await setup();
  const pur = await createPurchase(actor, { clientKey: randomUUID(), partyId: sup.id, items: [{ productId: a.id, qty: 10, price: 12000 }], payments: [] });
  const { sale } = await createSale(actor, { clientKey: randomUUID(), items: [{ productId: a.id, qty: 2, price: 15000 }], payments: [{ method: "cash", amount: 30000 }] });
  const cost = sale.costTotal;
  await editPurchase(actor, pur.id, { partyId: sup.id, items: [{ productId: a.id, qty: 10, price: 13000 }], payments: [] });
  const { db, schema } = await import("@/db");
  const { eq } = await import("drizzle-orm");
  const [s] = await db.select().from(schema.sales).where(eq(schema.sales.id, sale.id));
  assert.equal(s.costTotal, cost);
  const p = (await getProduct(actor.shopId, a.id))!;
  assert.equal(p.stock, 18);
});
