import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createProduct, productCatalog, setProductActive } from "@/server/products";
import { createSale, quickProductSearch } from "@/server/sales";
import { matchesAll, searchWords } from "@/lib/search-text";
import { newShop } from "./helpers";

test("ব্রাউজারের তালিকা: পুরো, পরে শুধু বদলানো, বন্ধ করাও আসে", async () => {
  const { actor } = await newShop();
  const a = await createProduct(actor, { name: "চেইন স্প্রোকেট", code: "CS-150", salePrice: 120000, purchasePrice: 90000, openingStock: 5, attributes: { bike_model: "Pulsar 150" } });
  const b = await createProduct(actor, { name: "ক্লাচ প্লেট", salePrice: 50000, openingStock: 3 });

  const full = await productCatalog(actor.shopId, { showCost: false });
  assert.equal(full.length, 2);
  assert.equal(full[0].purchasePrice, undefined); // কর্মচারী কেনা দাম পায় না

  const since = new Date();
  await new Promise((r) => setTimeout(r, 20));
  await createSale(actor, { clientKey: randomUUID(), items: [{ productId: a.id, qty: 1, price: 120000 }], payments: [{ method: "cash", amount: 120000 }] });
  await setProductActive(actor, b.id, false);
  const delta = await productCatalog(actor.shopId, { since, showCost: true });
  const byId = new Map(delta.map((p) => [p.id, p]));
  assert.equal(byId.get(a.id)?.stock, 4);
  assert.equal(byId.get(b.id)?.active, false);
});

test("ব্রাউজারের সার্চ আর সার্ভারের সার্চ একই ফল দেয়", async () => {
  const { actor } = await newShop();
  await createProduct(actor, { name: "চেইন স্প্রোকেট", code: "13101-KWP", salePrice: 1000, attributes: { bike_model: "Pulsar 150" } });
  await createProduct(actor, { name: "চেইন লক", salePrice: 1000, attributes: { bike_model: "R15" } });
  await createProduct(actor, { name: "হেডলাইট", salePrice: 1000, attributes: { bike_model: "Pulsar 150" } });
  const cat = await productCatalog(actor.shopId, { showCost: true });
  for (const q of ["চেইন", "pulsar 150", "13101kwp", "১৩১০১", "চেইন r15", "lock"]) {
    const server = (await quickProductSearch(actor.shopId, q)).map((p) => p.id).sort();
    const local = cat.filter((p) => matchesAll(p.s, searchWords(q))).map((p) => p.id).sort();
    assert.deepEqual(local, server, q);
  }
});
