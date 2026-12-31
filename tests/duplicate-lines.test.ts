import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createProduct, getProduct } from "@/server/products";
import { createParty } from "@/server/parties";
import { createSale, editSale, getSale } from "@/server/sales";
import { createSaleReturn } from "@/server/returns";
import { newShop } from "./helpers";

// একই মাল বিলে দুই লাইনে (চানচলের চাওয়া): সেভ, স্টক, লাভ, এডিট আর ফেরত ঠিক থাকে
test("একই মাল আলাদা দুই লাইনে", async () => {
  const { actor } = await newShop();
  const a = await createProduct(actor, { name: "মবিল ফিল্টার", salePrice: 12000, purchasePrice: 8000, openingStock: 5 });
  const c = await createParty(actor, { type: "customer", name: "করিম", phone: "01855555555" });

  const { sale } = await createSale(actor, {
    clientKey: randomUUID(),
    partyId: c.id,
    items: [{ productId: a.id, qty: 2, price: 12000 }, { productId: a.id, qty: 1, price: 11000 }],
    payments: [{ method: "cash", amount: 35000 }],
  });
  const full = await getSale(actor.shopId, sale.id);
  assert.equal(full!.items.length, 2, "দুই লাইন আলাদাই থাকে");
  assert.equal(sale.total, 35000);
  assert.equal(sale.costTotal, 3 * 8000);
  assert.equal((await getProduct(actor.shopId, a.id))!.stock, 2);

  // এডিট: দুই লাইন রেখে দ্বিতীয়টার পরিমাণ বাড়ানো
  const e = await editSale(actor, sale.id, {
    partyId: c.id,
    items: [{ productId: a.id, qty: 2, price: 12000 }, { productId: a.id, qty: 2, price: 11000 }],
    payments: [{ method: "cash", amount: 46000 }],
  });
  assert.equal(e.sale.costTotal, 4 * 8000);
  assert.equal((await getProduct(actor.shopId, a.id))!.stock, 1);
  const after = await getSale(actor.shopId, sale.id);
  assert.equal(after!.items.length, 2);

  // শুধু দ্বিতীয় লাইন থেকে ১টা ফেরত
  const second = after!.items.find((i) => i.price === 11000)!;
  await createSaleReturn(actor, { clientKey: randomUUID(), saleId: sale.id, items: [{ productId: a.id, saleItemId: second.id, qty: 1, price: 0 }], refund: 11000 });
  const ret = await getSale(actor.shopId, sale.id);
  assert.equal(ret!.items.find((i) => i.id === second.id)!.returnedQty, 1);
  assert.equal(ret!.items.find((i) => i.id !== second.id)!.returnedQty, 0);
  assert.equal((await getProduct(actor.shopId, a.id))!.stock, 2);
});
