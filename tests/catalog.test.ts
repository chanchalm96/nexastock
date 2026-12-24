import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createProduct, productCatalog, setProductActive } from "@/server/products";
import { createSale, quickProductSearch } from "@/server/sales";
import { broadSearch } from "@/lib/search-text";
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
  for (const q of ["চেইন", "pulsar 150", "13101kwp", "১৩১০১", "চেইন r15", "lock", "chain lock"]) {
    const server = (await quickProductSearch(actor.shopId, q)).map((p) => p.id).sort();
    const local = broadSearch(cat, q).map((p) => p.id).sort();
    assert.deepEqual(local, server, q);
  }
});

test("বড় সার্চ: সব শব্দ মেলা আগে, তারপর যেকোনো শব্দ, বাংলা বা উচ্চারণে লেখাও", async () => {
  const { actor } = await newShop();
  for (const [name, st] of [["Brake Lever FZ", 5], ["Suzuki Brake Pad Rear", 3], ["Brake Shoe Pulsar", 0], ["Pad Lock", 2], ["Clutch Cable", 9], ["UNIQUE BRAKE PAD FRONT", 0], ["Clutch Plate FZ", 4]] as const)
    await createProduct(actor, { name, salePrice: 1000, openingStock: st });
  const names = async (q: string) => (await quickProductSearch(actor.shopId, q)).map((p) => p.name);
  const r = await names("Brake Pad");
  assert.deepEqual(r.slice(0, 2), ["Suzuki Brake Pad Rear", "UNIQUE BRAKE PAD FRONT"]);
  assert.deepEqual(r.slice(2), ["Brake Lever FZ", "Brake Shoe Pulsar", "Pad Lock"]);
  assert.deepEqual((await names("ব্রেক প্যাড")).slice(0, 2), ["Suzuki Brake Pad Rear", "UNIQUE BRAKE PAD FRONT"]);
  assert.ok((await names("ব্রেক প্যাড")).includes("Brake Lever FZ"));
  assert.deepEqual((await names("brek pad")).slice(0, 2), ["Suzuki Brake Pad Rear", "UNIQUE BRAKE PAD FRONT"]);
  assert.deepEqual((await names("ক্লাচ প্লেট"))[0], "Clutch Plate FZ");
  assert.ok(!r.includes("Clutch Cable"));
  await createProduct(actor, { name: "YAMAHA FRONT BRAKE PAD FZ V2", salePrice: 1000, openingStock: 1 });
  await createProduct(actor, { name: "YAMAHA INDO REAR BRAKE PAD", salePrice: 1000, openingStock: 1 });
  // স্টক বেশি হলেও কম মেলা মাল ভালো মেলার উপরে যায় না
  await createProduct(actor, { name: "Suzuki Hand Brake Switch", salePrice: 1000, openingStock: 65 });
  const apd = await names("brake apd");
  assert.ok(apd.slice(0, 4).every((n) => /brake pad/i.test(n)), apd.join(", "));
  assert.ok(apd.indexOf("Suzuki Hand Brake Switch") > 3);
  for (const q of ["Yamaha Brake Pad", "Yamaha\u200b Brake Pad", "ইয়ামাহা ব্রেক প্যাড", "yamha brek pad", "yamaha brake apd"])
    assert.deepEqual((await names(q)).slice(0, 2).sort(), ["YAMAHA FRONT BRAKE PAD FZ V2", "YAMAHA INDO REAR BRAKE PAD"], q);
});
