import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createProduct } from "@/server/products";
import { createParty } from "@/server/parties";
import { createPurchase } from "@/server/purchases";
import { createSale } from "@/server/sales";
import { createExpense } from "@/server/expenses";
import { reportTable, TABLE_REPORTS, type TableReport } from "@/server/report-tables";
import { todayDhaka } from "@/lib/format";
import { newShop } from "./helpers";

test("সব টেবিল রিপোর্ট চলে, যোগফল মেলে", async () => {
  const { actor } = await newShop();
  const today = todayDhaka();
  const p = await createProduct(actor, { name: "এয়ার ফিল্টার", salePrice: 40000, purchasePrice: 25000, openingStock: 1 });
  const sup = await createParty(actor, { type: "supplier", name: "ফিল্টার হাউস" });
  const cus = await createParty(actor, { type: "customer", name: "রহিম" });
  await createPurchase(actor, { clientKey: randomUUID(), partyId: sup.id, items: [{ productId: p.id, qty: 4, price: 25000 }], payments: [{ method: "cash", amount: 60000 }] });
  await createSale(actor, { clientKey: randomUUID(), partyId: cus.id, items: [{ productId: p.id, qty: 2, price: 40000 }], payments: [{ method: "bkash", amount: 50000 }] });
  await createSale(actor, { clientKey: randomUUID(), items: [{ productId: p.id, qty: 1, price: 40000 }], payments: [{ method: "cash", amount: 40000 }] });
  await createExpense(actor, { clientKey: randomUUID(), amount: 10000 });

  const t: Record<string, Awaited<ReturnType<typeof reportTable>>> = {};
  for (const k of Object.keys(TABLE_REPORTS) as TableReport[]) t[k] = await reportTable(actor.shopId, k, today, today);

  assert.equal(t.customers.total![2], 120000);
  assert.equal(t.customers.rows.length, 2);
  assert.equal(t.customers.total![3], 30000);
  assert.equal(t.sellers.total![2], 120000);
  assert.equal(t.purchase_items.total![2], 100000);
  assert.equal(t.suppliers.total![4], 40000);
  assert.equal(t.expenses.total![2], 10000);
  assert.equal(t.cashflow.total![2], 90000); // বিকাশ ৫০০ + নগদ ৪০০
  assert.equal(t.cashflow.total![3], 70000); // কেনায় ৬০০ + খরচ ১০০
  assert.equal(t.stock.rows[0].cells[1], 2);
  assert.equal(t.items.total![2], 120000);

  // নতুন রিপোর্ট
  assert.equal(t.sales.rows.length, 2);
  assert.equal(t.sales.total![3], 120000);
  assert.equal(t.sales.total![6], 30000);
  assert.equal(t.purchases.total![4], 100000);
  assert.equal(t.purchases.total![6], 40000);
  // ২+১ পিস ৪০০ টাকায়, কেনা দাম ২৫০ করে: লাভ ৪৫০
  assert.equal(t.sale_profit.total![3], 120000);
  assert.equal(t.sale_profit.total![5], 45000);
  assert.equal(t.mobile_banking.rows.length, 1);
  assert.equal(t.mobile_banking.total![4], 50000);
  assert.equal(t.bank.rows.length, 0);
  assert.equal(t.cash_adjust.rows.length, 0);
  // ব্যালান্স শিট: নগদ ৪০০-৬০০-১০০ = -৩০০, বিকাশ ৫০০, স্টক ২×২৫০, পাওনা ৩০০; দেনা ৪০০
  const bs = Object.fromEntries(t.balance_sheet.rows.map((r) => [String(r.cells[0]), r.cells[1]]));
  assert.equal(bs["মোট সম্পদ"], -30000 + 50000 + 50000 + 30000);
  assert.equal(bs["মোট দেনা"], 40000);
  assert.equal(bs["মালিকের মূলধন (সম্পদ বাদ দেনা)"], 100000 - 40000);
});
