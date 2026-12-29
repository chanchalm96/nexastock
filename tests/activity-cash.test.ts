import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createProduct, adjustStock, updateProduct } from "@/server/products";
import { createParty, getParty, setPromiseDate } from "@/server/parties";
import { createSale, voidSale } from "@/server/sales";
import { adjustCash, balances, recentCashCounts, recordCashCount } from "@/server/cash";
import { listActivity } from "@/server/activity";
import { shopAlerts } from "@/server/alerts";
import { getQr, setQr } from "@/server/qr";
import { addDays, todayDhaka } from "@/lib/format";
import { newShop } from "./helpers";

test("কার্যকলাপের লগ: বিক্রি বাতিল, স্টক আর দাম বদল", async () => {
  const { actor } = await newShop("general");
  const p = await createProduct(actor, { name: "চিনি", salePrice: 12000, purchasePrice: 10000, openingStock: 10 });
  const s = await createSale(actor, { clientKey: randomUUID(), items: [{ productId: p.id, qty: 1, price: 12000 }], payments: [{ method: "cash", amount: 12000 }] });
  await voidSale(actor, s.sale.id);
  await adjustStock(actor, p.id, 8, "গুনে কম");
  await updateProduct(actor, p.id, { name: "চিনি", salePrice: 13000, purchasePrice: 10000 });
  const log = await listActivity(actor.shopId);
  assert.deepEqual(log.map((l) => l.action), ["price_change", "stock_adjust", "sale_void"]);
  assert.match(log[0].summary, /বিক্রি দাম 120\.00 থেকে 130\.00/);
  assert.match(log[1].summary, /স্টক 10 থেকে 8/);
  assert.equal(log[2].refId, s.sale.id);
  assert.equal(log[2].user, "টেস্ট");
});

test("দিনশেষে নগদ গোনা: পার্থক্য আর হিসাব ঠিক করা", async () => {
  const { actor } = await newShop("general");
  await adjustCash(actor, { direction: "in", amount: 500000, note: "শুরুর নগদ" });
  const a = await recordCashCount(actor, { counted: 500000 });
  assert.equal(a.diff, 0);
  const b = await recordCashCount(actor, { counted: 480000, note: "খুচরা কম", adjust: false });
  assert.equal(b.diff, -20000);
  assert.equal((await balances(actor.shopId)).cash, 500000);
  const c = await recordCashCount(actor, { counted: 480000, adjust: true });
  assert.equal(c.adjusted, true);
  assert.equal((await balances(actor.shopId)).cash, 480000);
  const list = await recentCashCounts(actor.shopId);
  assert.equal(list.length, 3);
  assert.ok((await listActivity(actor.shopId, { action: "cash_count" })).length === 3);
  await assert.rejects(recordCashCount(actor, { counted: -5 }));
});

test("বাকি দেওয়ার তারিখ আর খবরের ঘণ্টা", async () => {
  const { actor } = await newShop("general");
  const c = await createParty(actor, { type: "customer", name: "করিম", opening: 30000 });
  await setPromiseDate(actor, c.id, addDays(todayDhaka(), 3));
  assert.equal((await getParty(actor.shopId, c.id))!.promiseDate, addDays(todayDhaka(), 3));
  assert.ok(!(await shopAlerts(actor.shopId, { stock: false, dues: true })).some((a) => a.kind === "promise"));
  await setPromiseDate(actor, c.id, todayDhaka());
  const al = (await shopAlerts(actor.shopId, { stock: false, dues: true })).find((a) => a.kind === "promise");
  assert.equal(al?.count, 1);
  assert.equal(al?.amount, 30000);
  await setPromiseDate(actor, c.id, null);
  assert.equal((await getParty(actor.shopId, c.id))!.promiseDate, null);
  await assert.rejects(setPromiseDate(actor, c.id, "kal"));
});

test("রসিদের QR রাখা ও মোছা", async () => {
  const { actor } = await newShop("general");
  assert.equal(await getQr(actor.shopId), null);
  await setQr(actor, "data:image/png;base64,iVBORw0KGgo=", "বিকাশ 01700000000");
  assert.deepEqual(await getQr(actor.shopId), { data: "data:image/png;base64,iVBORw0KGgo=", label: "বিকাশ 01700000000" });
  await assert.rejects(setQr(actor, "javascript:alert(1)"));
  await setQr(actor, null);
  assert.equal(await getQr(actor.shopId), null);
});
