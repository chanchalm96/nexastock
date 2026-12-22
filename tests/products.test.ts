import { test } from "node:test";
import assert from "node:assert/strict";
import { createProduct, listProducts, adjustStock, importProducts, updateProduct, addField, getProduct, stockHistory } from "@/server/products";
import { newShop } from "./helpers";

test("প্রোডাক্ট বানানো, বাড়তি ঘরে সার্চ, স্টক ঠিক করা", async () => {
  const { actor } = await newShop("bike_parts");
  const p = await createProduct(actor, {
    name: "ক্লাচ প্লেট",
    code: "13101-KWP",
    salePrice: 85000,
    purchasePrice: 70000,
    openingStock: 10,
    attributes: { part_no: "22201-KYJ-901", bike_model: "Yamaha R15 V3, MT15", rack: "A-3" },
  });
  assert.equal(p.stock, 10);

  for (const q of ["ক্লাচ", "r15", "mt15", "22201", "22201kyj", "13101 kwp", "yamaha ক্লাচ"]) {
    const r = await listProducts(actor.shopId, { q });
    assert.equal(r.rows.length, 1, `"${q}" দিয়ে পাওয়া উচিত`);
  }
  // র‍্যাক সার্চে নেই (searchable: false)
  assert.equal((await listProducts(actor.shopId, { q: "A-3" })).rows.length, 0);

  await assert.rejects(createProduct(actor, { name: "অন্য", code: "13101-KWP" }), /আগেই/);

  await adjustStock(actor, p.id, 7, "গুনে কম পাওয়া গেছে");
  assert.equal((await getProduct(actor.shopId, p.id))!.stock, 7);
  const h = await stockHistory(actor.shopId, p.id);
  assert.deepEqual(h.map((m) => [m.kind, m.qty]), [["adjust", -3], ["opening", 10]]);

  await updateProduct(actor, p.id, { name: "ক্লাচ প্লেট সেট", code: "13101-KWP", salePrice: 90000, attributes: { bike_model: "FZ25" } });
  assert.equal((await listProducts(actor.shopId, { q: "fz25" })).rows.length, 1);
  assert.equal((await listProducts(actor.shopId, { q: "mt15" })).rows.length, 0);
});

test("নিজের ঘর যোগ আর অন্য দোকানের ডাটা আলাদা", async () => {
  const a = await newShop("clothing");
  const b = await newShop("clothing");
  await addField(a.actor, { label: "কাপড়ের ধরন", type: "text", searchable: true });
  await createProduct(a.actor, { name: "শার্ট", attributes: { size: "XL", color: "নীল" } });
  assert.equal((await listProducts(a.actor.shopId, { q: "নীল xl" })).rows.length, 1);
  assert.equal((await listProducts(b.actor.shopId, { q: "শার্ট" })).rows.length, 0);
});

test("Excel ইমপোর্ট: নতুন ও পুরোনো কোড", async () => {
  const { actor } = await newShop("bike_parts");
  const r1 = await importProducts(actor, [
    { name: "ব্রেক শু", code: "BS-1", category: "ব্রেক", salePrice: 45000, purchasePrice: 30000, stock: 5, attributes: { bike_model: "Pulsar" } },
    { name: "স্পার্ক প্লাগ", code: "SP-1", salePrice: 25000, stock: 0 },
    { name: "", code: "X" },
    { name: "দুইবার", code: "SP-1" },
  ]);
  assert.deepEqual([r1.created, r1.updated, r1.skipped], [2, 0, 2]);
  const r2 = await importProducts(actor, [{ name: "ব্রেক শু (নতুন)", code: "BS-1", salePrice: 50000, stock: 99 }]);
  assert.equal(r2.updated, 1);
  const list = await listProducts(actor.shopId, { q: "pulsar" });
  assert.equal(list.rows[0].name, "ব্রেক শু (নতুন)");
  assert.equal(list.rows[0].stock, 5); // আপডেটে স্টক বদলায় না
  assert.equal(list.rows[0].category, "ব্রেক");
});
