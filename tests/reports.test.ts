import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createProduct, getProduct } from "@/server/products";
import { createParty, getParty } from "@/server/parties";
import { createPurchase, newAvgCost } from "@/server/purchases";
import { createSale } from "@/server/sales";
import { createSaleReturn } from "@/server/returns";
import { createExpense, getExpenseCategories } from "@/server/expenses";
import { adjustCash, balances } from "@/server/cash";
import { dayBook, profitLoss, dashboard } from "@/server/reports";
import { todayDhaka } from "@/lib/format";
import { newShop } from "./helpers";

test("গড় কেনা দাম", () => {
  assert.equal(newAvgCost(10, 10000, 10, 12000), 11000);
  assert.equal(newAvgCost(-3, 10000, 5, 12000), 12000);
  assert.equal(newAvgCost(0, 0, 4, 5000), 5000);
});

test("কেনা, বিক্রি, খরচ, দিনের হিসাব আর লাভ-ক্ষতি", async () => {
  const { actor } = await newShop();
  const today = todayDhaka();
  const p = await createProduct(actor, { name: "টায়ার", purchasePrice: 100000, salePrice: 150000, openingStock: 2 });
  const sup = await createParty(actor, { type: "supplier", name: "টায়ার ঘর" });

  await adjustCash(actor, { direction: "in", amount: 500000, note: "শুরুর নগদ" });

  // ৮টা কিনলাম ১,২০০ করে, ৪০০ ছাড়, ৫,০০০ নগদ দিলাম, বাকি দেনা
  await createPurchase(actor, {
    clientKey: randomUUID(),
    partyId: sup.id,
    items: [{ productId: p.id, qty: 8, price: 120000, salePrice: 160000 }],
    discount: 40000,
    payments: [{ method: "cash", amount: 500000 }],
  });
  const after = (await getProduct(actor.shopId, p.id))!;
  assert.equal(after.stock, 10);
  assert.equal(after.salePrice, 160000);
  assert.equal(after.purchasePrice, 120000);
  // ছাড়ের পর প্রতিটা ১,১৫০: (2*1000 + 8*1150) / 10 = 1120
  assert.equal(after.avgCost, 112000);
  assert.equal((await getParty(actor.shopId, sup.id))!.balance, -(960000 - 40000 - 500000));

  const { sale } = await createSale(actor, {
    clientKey: randomUUID(),
    items: [{ productId: p.id, qty: 3, price: 160000 }],
    payments: [{ method: "cash", amount: 480000 }],
  });
  assert.equal(sale.costTotal, 3 * 112000);
  await createSaleReturn(actor, { clientKey: randomUUID(), items: [{ productId: p.id, qty: 1, price: 160000 }], refund: 160000 });

  const cats = await getExpenseCategories(actor.shopId);
  await createExpense(actor, { clientKey: randomUUID(), categoryId: cats[0].id, amount: 30000, note: "নাস্তা" });

  const bal = await balances(actor.shopId);
  assert.equal(bal.cash, 500000 - 500000 + 480000 - 160000 - 30000);

  const db = await dayBook(actor.shopId, today);
  const cash = db.perMethod.find((m) => m.method === "cash")!;
  assert.equal(cash.opening, 0);
  assert.equal(cash.in, 500000 + 480000);
  assert.equal(cash.out, 500000 + 160000 + 30000);
  assert.equal(cash.closing, bal.cash);
  assert.equal(db.entries.length, 5);

  const pl = await profitLoss(actor.shopId, today, today);
  assert.equal(pl.netSales, 480000 - 160000);
  assert.equal(pl.cogs, 3 * 112000 - 112000);
  assert.equal(pl.gross, 320000 - 224000);
  assert.equal(pl.net, 320000 - 224000 - 30000);

  const d = await dashboard(actor.shopId);
  assert.equal(d.today.total, 480000);
  assert.equal(d.week.length, 7);
  assert.equal(d.week[6].total, 480000); // ইনভয়েস ছাড়া ফেরত বিক্রির returned_total-এ যায় না
});
