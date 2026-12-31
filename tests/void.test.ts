import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createProduct, getProduct } from "@/server/products";
import { createParty, getParty } from "@/server/parties";
import { avgCostAfterRemoving, createPurchase, listPurchases, voidPurchase } from "@/server/purchases";
import { createExpense, listExpenses, voidExpense } from "@/server/expenses";
import { adjustCash, balances } from "@/server/cash";
import { dayBook, profitLoss } from "@/server/reports";
import { todayDhaka } from "@/lib/format";
import { newShop } from "./helpers";

test("গড় কেনা দাম ফেরত", () => {
  assert.equal(avgCostAfterRemoving(10, 11000, 5, 12000), 10000);
  assert.equal(avgCostAfterRemoving(5, 12000, 5, 12000), 12000); // সব গেলে আগের গড়ই থাকে
  assert.equal(avgCostAfterRemoving(3, 12000, 5, 12000), 12000);
});

test("কেনা বাতিল: স্টক, গড় দাম, ক্যাশ আর দেনা আগের মতো", async () => {
  const { actor } = await newShop();
  const today = todayDhaka();
  const p = await createProduct(actor, { name: "চেইন", purchasePrice: 10000, salePrice: 15000, openingStock: 10 });
  const sup = await createParty(actor, { type: "supplier", name: "চেইন হাউস" });
  await adjustCash(actor, { direction: "in", amount: 100000 });
  const before = (await getProduct(actor.shopId, p.id))!;

  const pur = await createPurchase(actor, {
    clientKey: randomUUID(),
    partyId: sup.id,
    items: [{ productId: p.id, qty: 10, price: 12000 }],
    payments: [{ method: "cash", amount: 50000 }],
  });
  assert.equal((await getProduct(actor.shopId, p.id))!.avgCost, 11000);
  assert.equal((await getParty(actor.shopId, sup.id))!.balance, -70000);

  await voidPurchase(actor, pur.id);
  const after = (await getProduct(actor.shopId, p.id))!;
  assert.equal(after.stock, 10);
  assert.equal(after.avgCost, before.avgCost);
  assert.equal((await getParty(actor.shopId, sup.id))!.balance, 0);
  assert.equal((await balances(actor.shopId)).cash, 100000);
  await assert.rejects(voidPurchase(actor, pur.id), /আগেই বাতিল/);

  const list = await listPurchases(actor.shopId, { from: today, to: today });
  assert.equal(list.count, 1);
  assert.equal(list.total, 0);
  const day = await dayBook(actor.shopId, today);
  assert.equal(day.purchases.total, 0);
});

test("খরচ বাতিল: টাকা ক্যাশে ফেরত, রিপোর্টে খরচ নেই", async () => {
  const { actor } = await newShop();
  const today = todayDhaka();
  await adjustCash(actor, { direction: "in", amount: 100000 });
  const e = await createExpense(actor, { clientKey: randomUUID(), amount: 20000, note: "ভুল" });
  await createExpense(actor, { clientKey: randomUUID(), amount: 5000, note: "চা" });
  assert.equal((await balances(actor.shopId)).cash, 75000);

  await voidExpense(actor, e.id);
  assert.equal((await balances(actor.shopId)).cash, 95000);
  const list = await listExpenses(actor.shopId, { from: today, to: today });
  assert.equal(list.rows.length, 2);
  assert.equal(list.total, 5000);
  const pl = await profitLoss(actor.shopId, today, today);
  assert.equal(pl.expenses, 5000);
  await assert.rejects(voidExpense(actor, e.id), /আগেই বাতিল/);
});
