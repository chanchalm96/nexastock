import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { waLink, waNumber } from "@/lib/wa";
import { dueShareText, linkToken, readToken, saleShareText } from "@/server/share";
import { createProduct } from "@/server/products";
import { createParty } from "@/server/parties";
import { createPurchase } from "@/server/purchases";
import { createSale } from "@/server/sales";
import { expiringProducts, restockList } from "@/server/restock";
import { setupSteps } from "@/server/onboarding";
import { addDays, todayDhaka } from "@/lib/format";
import { newShop } from "./helpers";

test("WhatsApp নম্বর চেনা আর লিংক", () => {
  assert.equal(waNumber("01712345678"), "8801712345678");
  assert.equal(waNumber("০১৭১২-৩৪৫৬৭৮"), "8801712345678");
  assert.equal(waNumber("+8801712345678"), "8801712345678");
  assert.equal(waNumber("1712345678"), "8801712345678");
  assert.equal(waNumber("12345"), null);
  assert.equal(waNumber(null), null);
  assert.match(waLink("01712345678", "হ্যালো"), /^https:\/\/wa\.me\/8801712345678\?text=%E0/);
  assert.match(waLink(null, "x"), /^https:\/\/wa\.me\/\?text=x$/);
});

test("লিংকের সই: ঠিক সই খোলে, অন্য ধরন বা বদলানো সই খোলে না", () => {
  const id = randomUUID();
  const tok = linkToken("r", id);
  assert.equal(readToken("r", tok), id);
  assert.equal(readToken("s", tok), null);
  assert.equal(readToken("r", tok.slice(0, -1) + (tok.endsWith("A") ? "B" : "A")), null);
  assert.equal(readToken("r", `${randomUUID()}.${tok.split(".")[1]}`), null);
  assert.equal(readToken("r", "abc"), null);
});

test("WhatsApp বার্তার লেখা", () => {
  const txt = saleShareText({ shop: { name: "সারা মোটরস", phone: "01719854500" }, invoiceNo: 12, date: "2026-12-29", partyName: "রহিম", items: [{ name: "ক্লাচ প্লেট", qty: 2, total: 170000 }], total: 170000, paid: 100000, due: 70000, balance: 120000, url: "https://x/r/1" });
  assert.match(txt, /ইনভয়েস #১২/);
  assert.match(txt, /বাকি/);
  assert.match(txt, /আগের সহ মোট বাকি/);
  assert.match(txt, /https:\/\/x\/r\/1/);
  const due = dueShareText({ shop: { name: "সারা মোটরস" }, partyName: "রহিম", balance: 50000, type: "customer", url: "https://x/s/1" });
  assert.match(due, /মোট বাকি ৳?৫০০/);
});

test("কী কিনতে হবে: কম স্টক আর বিক্রির গতি, শেষ সাপ্লায়ার", async () => {
  const { actor } = await newShop("bike_parts");
  const sup = await createParty(actor, { type: "supplier", name: "চাঁদনী অটো", phone: "01811111111" });
  const fast = await createProduct(actor, { name: "ব্রেক শু", salePrice: 50000, purchasePrice: 30000, openingStock: 0, lowStock: 2 });
  const fine = await createProduct(actor, { name: "হেলমেট", salePrice: 200000, purchasePrice: 150000, openingStock: 50, lowStock: 2 });
  await createPurchase(actor, { clientKey: randomUUID(), partyId: sup.id, items: [{ productId: fast.id, qty: 12, price: 30000 }], payments: [{ method: "cash", amount: 360000 }] });
  await createSale(actor, { clientKey: randomUUID(), items: [{ productId: fast.id, qty: 11, price: 50000 }, { productId: fine.id, qty: 1, price: 200000 }], payments: [{ method: "cash", amount: 750000 }] });
  const list = await restockList(actor.shopId);
  assert.deepEqual(list.map((r) => r.name), ["ব্রেক শু"]);
  assert.equal(list[0].stock, 1);
  assert.equal(list[0].sold30, 11);
  assert.equal(list[0].need, 10);
  assert.equal(list[0].supplierName, "চাঁদনী অটো");
  assert.equal(list[0].lastPrice, 30000);
});

test("মেয়াদ শেষ হতে যাওয়া মাল", async () => {
  const { actor } = await newShop("pharmacy");
  const today = todayDhaka();
  await createProduct(actor, { name: "নাপা", salePrice: 100, openingStock: 10, attributes: { expiry: addDays(today, 10), batch: "B1" } });
  await createProduct(actor, { name: "পুরোনো সিরাপ", salePrice: 100, openingStock: 3, attributes: { expiry: addDays(today, -2) } });
  await createProduct(actor, { name: "নতুন", salePrice: 100, openingStock: 3, attributes: { expiry: addDays(today, 200) } });
  await createProduct(actor, { name: "শেষ হয়ে গেছে", salePrice: 100, openingStock: 0, attributes: { expiry: addDays(today, 5) } });
  const r = await expiringProducts(actor.shopId, 30);
  assert.deepEqual(r.map((x) => x.name), ["পুরোনো সিরাপ", "নাপা"]);
  assert.equal(r[1].batch, "B1");
});

test("নতুন দোকানের চেকলিস্ট", async () => {
  const { actor } = await newShop("general");
  const before = await setupSteps(actor.shopId, actor.userId);
  assert.ok(before.every((s) => !s.done));
  const p = await createProduct(actor, { name: "চা", salePrice: 1000, openingStock: 5 });
  await createSale(actor, { clientKey: randomUUID(), items: [{ productId: p.id, qty: 1, price: 1000 }], payments: [{ method: "cash", amount: 1000 }] });
  const after = Object.fromEntries((await setupSteps(actor.shopId, actor.userId)).map((s) => [s.key, s.done]));
  assert.equal(after.products, true);
  assert.equal(after.sale, true);
  assert.equal(after.cash, false);
});
