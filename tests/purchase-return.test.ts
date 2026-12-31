import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createProduct, getProduct } from "@/server/products";
import { createParty, getParty } from "@/server/parties";
import { createPurchase } from "@/server/purchases";
import { createPurchaseReturn } from "@/server/purchase-returns";
import { balances } from "@/server/cash";
import { dayBook } from "@/server/reports";
import { todayDhaka } from "@/lib/format";
import { newShop } from "./helpers";

test("সাপ্লায়ারকে মাল ফেরত: স্টক কমে, আগে দেনা থেকে কাটে, বাকিটা নগদে", async () => {
  const { actor } = await newShop();
  const p = await createProduct(actor, { name: "স্পার্ক প্লাগ", salePrice: 30000, purchasePrice: 20000, openingStock: 0 });
  const sup = await createParty(actor, { type: "supplier", name: "প্লাগ হাউস" });
  const cus = await createParty(actor, { type: "customer", name: "করিম" });
  // ১০টা ২০০ করে, ১,০০০ নগদ দিলাম, ১,০০০ দেনা
  await createPurchase(actor, { clientKey: randomUUID(), partyId: sup.id, items: [{ productId: p.id, qty: 10, price: 20000 }], payments: [{ method: "cash", amount: 100000 }] });
  assert.equal((await getParty(actor.shopId, sup.id))!.balance, -100000);

  // ৬টা ফেরত = ১,২০০; দেনা থেকে ১,০০০ কাটে, ২০০ নগদে পেলাম
  const key = randomUUID();
  const ret = await createPurchaseReturn(actor, { clientKey: key, partyId: sup.id, items: [{ productId: p.id, qty: 6, price: 20000 }], refund: 20000 });
  assert.equal(ret.total, 120000);
  assert.equal(ret.dueAdjusted, 100000);
  const again = await createPurchaseReturn(actor, { clientKey: key, partyId: sup.id, items: [{ productId: p.id, qty: 6, price: 20000 }], refund: 20000 });
  assert.equal(again.id, ret.id);

  const prod = (await getProduct(actor.shopId, p.id))!;
  assert.equal(prod.stock, 4);
  assert.equal(prod.avgCost, 20000);
  assert.equal((await getParty(actor.shopId, sup.id))!.balance, 0);
  assert.equal((await balances(actor.shopId)).cash, -100000 + 20000);
  const day = await dayBook(actor.shopId, todayDhaka());
  assert.ok(day.entries.some((e) => e.kind === "purchase_return" && e.amount === 20000 && e.ref === `#${ret.returnNo}`));

  await assert.rejects(createPurchaseReturn(actor, { clientKey: randomUUID(), partyId: cus.id, items: [{ productId: p.id, qty: 1, price: 1 }], refund: 0 }), /সাপ্লায়ার/);
});
