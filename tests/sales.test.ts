import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { createProduct, getProduct } from "@/server/products";
import { createParty, getParty, partyStatement, recordPartyPayment } from "@/server/parties";
import { createSale, voidSale, getSale } from "@/server/sales";
import { createSaleReturn } from "@/server/returns";
import { newShop } from "./helpers";

async function cashTotal(shopId: string, method = "cash") {
  const rows = await db.select().from(schema.cashEntries).where(and(eq(schema.cashEntries.shopId, shopId), eq(schema.cashEntries.method, method)));
  return rows.reduce((s, r) => s + (r.direction === "in" ? r.amount : -r.amount), 0);
}

test("নগদ বিক্রি: স্টক কমে, ক্যাশ বাড়ে, বেশি টাকা দিলে ফেরত", async () => {
  const { actor } = await newShop();
  const p = await createProduct(actor, { name: "প্লাগ", salePrice: 32000, purchasePrice: 22000, openingStock: 10 });
  const key = randomUUID();
  const r = await createSale(actor, {
    clientKey: key,
    items: [{ productId: p.id, qty: 3, price: 32000 }],
    discount: 6000,
    payments: [{ method: "cash", amount: 100000 }],
  });
  assert.equal(r.sale.total, 90000);
  assert.equal(r.sale.paid, 90000);
  assert.equal(r.change, 10000);
  assert.equal(r.sale.costTotal, 66000);
  assert.equal((await getProduct(actor.shopId, p.id))!.stock, 7);
  assert.equal(await cashTotal(actor.shopId), 90000);

  // একই ফর্ম আবার পাঠালে নতুন বিক্রি হয় না
  const again = await createSale(actor, { clientKey: key, items: [{ productId: p.id, qty: 3, price: 32000 }], payments: [] });
  assert.equal(again.duplicate, true);
  assert.equal((await getProduct(actor.shopId, p.id))!.stock, 7);
});

test("বাকিতে বিক্রি, আংশিক বিকাশ, বাকি আদায়, ফেরত, বাতিল", async () => {
  const { actor } = await newShop();
  const p = await createProduct(actor, { name: "চেইন কিট", salePrice: 320000, purchasePrice: 265000, openingStock: 5 });
  const c = await createParty(actor, { type: "customer", name: "রহিম মোটরস", phone: "01811111111", opening: 50000 });
  assert.equal(c.balance, 50000);

  await assert.rejects(
    createSale(actor, { clientKey: randomUUID(), items: [{ productId: p.id, qty: 1, price: 320000 }], payments: [] }),
    /কাস্টমার বেছে নিন/,
  );

  const { sale } = await createSale(actor, {
    clientKey: randomUUID(),
    partyId: c.id,
    items: [{ productId: p.id, qty: 2, price: 320000 }],
    payments: [{ method: "bkash", amount: 200000 }],
  });
  assert.equal(sale.due, 440000);
  assert.equal((await getParty(actor.shopId, c.id))!.balance, 490000);
  assert.equal(await cashTotal(actor.shopId, "bkash"), 200000);

  await recordPartyPayment(actor, { clientKey: randomUUID(), partyId: c.id, amount: 100000, discount: 5000 });
  assert.equal((await getParty(actor.shopId, c.id))!.balance, 385000);

  // ১টা ফেরত, পুরোটা বাকি থেকে কাটা
  const full = await getSale(actor.shopId, sale.id);
  const ret = await createSaleReturn(actor, {
    clientKey: randomUUID(),
    saleId: sale.id,
    items: [{ productId: p.id, saleItemId: full!.items[0].id, qty: 1, price: 0 }],
    refund: 0,
  });
  assert.equal(ret.total, 320000);
  assert.equal((await getParty(actor.shopId, c.id))!.balance, 65000);
  assert.equal((await getProduct(actor.shopId, p.id))!.stock, 4);
  await assert.rejects(
    createSaleReturn(actor, { clientKey: randomUUID(), saleId: sale.id, items: [{ productId: p.id, saleItemId: full!.items[0].id, qty: 2, price: 0 }], refund: 0 }),
    /সর্বোচ্চ/,
  );
  await assert.rejects(voidSale(actor, sale.id), /ফেরত হয়েছে/);

  const st = await partyStatement(actor.shopId, c.id);
  assert.equal(st.at(-1)!.balance, 65000);
  assert.deepEqual(st.map((s) => s.kind), ["opening", "sale", "collection", "sale_return"]);
});

test("বিক্রি বাতিল করলে সব ফেরত আসে", async () => {
  const { actor } = await newShop();
  const p = await createProduct(actor, { name: "ফিল্টার", salePrice: 65000, purchasePrice: 45000, openingStock: 4 });
  const c = await createParty(actor, { type: "customer", name: "করিম" });
  const { sale } = await createSale(actor, {
    clientKey: randomUUID(),
    partyId: c.id,
    items: [{ productId: p.id, qty: 2, price: 65000 }],
    payments: [{ method: "cash", amount: 30000 }],
  });
  await voidSale(actor, sale.id);
  assert.equal((await getProduct(actor.shopId, p.id))!.stock, 4);
  assert.equal((await getParty(actor.shopId, c.id))!.balance, 0);
  assert.equal(await cashTotal(actor.shopId), 0);
  await assert.rejects(voidSale(actor, sale.id), /আগেই/);
});

test("সাপ্লায়ারের দেনা শোধ", async () => {
  const { actor } = await newShop();
  const s = await createParty(actor, { type: "supplier", name: "ঢাকা পার্টস হাউস", opening: 1000000 });
  assert.equal(s.balance, -1000000);
  await recordPartyPayment(actor, { clientKey: randomUUID(), partyId: s.id, amount: 400000, method: "bank" });
  assert.equal((await getParty(actor.shopId, s.id))!.balance, -600000);
  assert.equal(await cashTotal(actor.shopId, "bank"), -400000);
});

test("একই client_key দিয়ে একসাথে দুইবার পাঠালে একটাই বিক্রি", async () => {
  const { actor } = await newShop();
  const p = await createProduct(actor, { name: "বল্টু", salePrice: 1000, openingStock: 10 });
  const input = { clientKey: randomUUID(), items: [{ productId: p.id, qty: 1, price: 1000 }], discount: 12.4, payments: [{ method: "cash", amount: 1000 }] };
  const [a, b] = await Promise.all([createSale(actor, input), createSale(actor, input)]);
  assert.equal(a.sale.id, b.sale.id);
  assert.equal(a.sale.discount, 12);
  assert.equal((await getProduct(actor.shopId, p.id))!.stock, 9);
});

test("বিলে ছাড় থাকলে ফেরতের টাকাও সেই অনুপাতে, একই লাইন দুইবার দিলে সীমা মানা হয়", async () => {
  const { actor } = await newShop();
  const p = await createProduct(actor, { name: "ব্রেক প্যাড", salePrice: 50000, purchasePrice: 30000, openingStock: 10 });
  // ২টা ৫০০ করে = ১,০০০, বিলে ১০০ ছাড় => ৯০০
  const { sale } = await createSale(actor, { clientKey: randomUUID(), items: [{ productId: p.id, qty: 2, price: 50000 }], discount: 10000, payments: [{ method: "cash", amount: 90000 }] });
  const full = (await getSale(actor.shopId, sale.id))!;
  const si = full.items[0];
  await assert.rejects(
    createSaleReturn(actor, { clientKey: randomUUID(), saleId: sale.id, items: [{ saleItemId: si.id, productId: p.id, qty: 2, price: 0 }, { saleItemId: si.id, productId: p.id, qty: 1, price: 0 }], refund: 0 }),
    /সর্বোচ্চ/,
  );
  const ret = await createSaleReturn(actor, { clientKey: randomUUID(), saleId: sale.id, items: [{ saleItemId: si.id, productId: p.id, qty: 2, price: 0 }], refund: 90000 });
  assert.equal(ret.total, 90000);
  assert.equal((await getProduct(actor.shopId, p.id))!.stock, 10);
});

test("বিক্রি এডিট: আগের লাইন ফেরত, নতুন লাইন বসে, নম্বর একই, আবার এডিট আর বাতিলেও হিসাব মেলে", async () => {
  const { editSale } = await import("@/server/sales");
  const { actor } = await newShop();
  const a = await createProduct(actor, { name: "প্লাগ", salePrice: 30000, purchasePrice: 20000, openingStock: 10 });
  const b = await createProduct(actor, { name: "ফিল্টার", salePrice: 50000, purchasePrice: 35000, openingStock: 5 });
  const c = await createParty(actor, { type: "customer", name: "করিম", phone: "01822222222" });

  const { sale } = await createSale(actor, {
    clientKey: randomUUID(),
    items: [{ productId: a.id, qty: 3, price: 30000 }],
    payments: [{ method: "cash", amount: 90000 }],
  });
  assert.equal(await cashTotal(actor.shopId), 90000);

  // প্লাগ ২টা, ফিল্টার ১টা, কাস্টমার করিম, ৩০০ টাকা বিকাশ, বাকি
  const r = await editSale(actor, sale.id, {
    partyId: c.id,
    items: [
      { productId: a.id, qty: 2, price: 30000 },
      { productId: b.id, qty: 1, price: 50000 },
    ],
    payments: [{ method: "bkash", amount: 30000 }],
  });
  assert.equal(r.sale.invoiceNo, sale.invoiceNo);
  assert.equal(r.sale.total, 110000);
  assert.equal(r.sale.due, 80000);
  assert.equal(r.sale.costTotal, 2 * 20000 + 35000);
  assert.equal((await getProduct(actor.shopId, a.id))!.stock, 8);
  assert.equal((await getProduct(actor.shopId, b.id))!.stock, 4);
  assert.equal(await cashTotal(actor.shopId), 0);
  assert.equal(await cashTotal(actor.shopId, "bkash"), 30000);
  assert.equal((await getParty(actor.shopId, c.id))!.balance, 80000);
  const full = await getSale(actor.shopId, sale.id);
  assert.equal(full!.items.length, 2);
  assert.deepEqual(full!.payments.map((p) => [p.method, p.amount]), [["bkash", 30000]]);

  // আবার এডিট: নগদে পুরো টাকা, কাস্টমার ছাড়া
  await editSale(actor, sale.id, { items: [{ productId: b.id, qty: 2, price: 50000 }], payments: [{ method: "cash", amount: 100000 }] });
  assert.equal((await getProduct(actor.shopId, a.id))!.stock, 10);
  assert.equal((await getProduct(actor.shopId, b.id))!.stock, 3);
  assert.equal(await cashTotal(actor.shopId), 100000);
  assert.equal(await cashTotal(actor.shopId, "bkash"), 0);
  assert.equal((await getParty(actor.shopId, c.id))!.balance, 0);

  // বাতিল করলে সব আগের অবস্থায়
  await voidSale(actor, sale.id);
  assert.equal((await getProduct(actor.shopId, b.id))!.stock, 5);
  assert.equal(await cashTotal(actor.shopId), 0);
  await assert.rejects(editSale(actor, sale.id, { items: [{ productId: a.id, qty: 1, price: 30000 }], payments: [] }), /বাতিল/);
});
