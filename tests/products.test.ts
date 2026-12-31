import { test } from "node:test";
import assert from "node:assert/strict";
import { createProduct, listProducts, adjustStock, importProducts, updateProduct, addField, getProduct, stockHistory, previewProductImport } from "@/server/products";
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

test("প্রোডাক্টের ছাড়, বন্ধ অবস্থায় বানানো আর ছবি", async () => {
  const { actor } = await newShop("general");
  const { setProductImage, getProductImage } = await import("@/server/product-images");
  const a = await createProduct(actor, { name: "হেলমেট", salePrice: 150000, discount: 1000, discountPct: true });
  assert.equal(a.discount, 1000);
  assert.equal(a.discountPct, true);
  const b = await createProduct(actor, { name: "গ্লাভস", salePrice: 50000, discount: 5000, active: false });
  assert.equal(b.discount, 5000);
  assert.equal(b.discountPct, false);
  assert.equal(b.active, false);
  await assert.rejects(createProduct(actor, { name: "ভুল", salePrice: 1000, discount: 20000 }), /বেশি/);
  await assert.rejects(createProduct(actor, { name: "ভুল২", salePrice: 1000, discount: 10100, discountPct: true }), /১০০%/);
  // ছাড় না পাঠালে আগেরটা থাকে, null পাঠালে মুছে যায়
  const a2 = await updateProduct(actor, a.id, { name: "হেলমেট", salePrice: 150000 });
  assert.equal(a2.discount, 1000);
  const a3 = await updateProduct(actor, a.id, { name: "হেলমেট", salePrice: 150000, discount: null });
  assert.equal(a3.discount, null);

  const img = "data:image/jpeg;base64,AAAA";
  await setProductImage(actor, a.id, img);
  assert.equal(await getProductImage(actor.shopId, a.id), img);
  const other = await newShop("general");
  assert.equal(await getProductImage(other.actor.shopId, a.id), null);
  await assert.rejects(setProductImage(other.actor, a.id, img), /পাওয়া যায়নি/);
  await assert.rejects(setProductImage(actor, a.id, "data:text/html;base64,AAAA"), /PNG/);
  await setProductImage(actor, a.id, null);
  assert.equal(await getProductImage(actor.shopId, a.id), null);
});

test("কোড ছাড়া প্রোডাক্ট নাম দিয়ে মেলে, আবার ইমপোর্টে দুইবার হয় না", async () => {
  const { actor } = await newShop();
  const rows = [
    { name: "Clutch Plate FZ", purchasePrice: 30050, salePrice: 45000, stock: 2.5 },
    { name: "Brake Shoe", code: "B1", salePrice: 0 },
    { name: "clutch  plate fz", salePrice: 1 },
  ];
  const r1 = await importProducts(actor, rows);
  assert.deepEqual([r1.created, r1.updated, r1.skipped], [2, 0, 1]);
  assert.equal((await previewProductImport(actor.shopId, rows)).existing, 2);
  const r2 = await importProducts(actor, [{ name: "Clutch Plate FZ", salePrice: 46000, stock: 99 }]);
  assert.deepEqual([r2.created, r2.updated], [0, 1]);
  const l = await listProducts(actor.shopId, { q: "clutch" });
  assert.equal(l.rows.length, 1);
  assert.equal(l.rows[0].salePrice, 46000);
  assert.equal(l.rows[0].stock, 2.5);
});

test("প্রোডাক্টের তালিকায় কাছাকাছি বানানেও খুঁজে পায় (hundle, handel, হ্যান্ডেল)", async () => {
  const { listProducts } = await import("@/server/products");
  const { actor } = await newShop();
  await createProduct(actor, { name: "Suzuki Handle Bar Gixxer", salePrice: 150000 });
  await createProduct(actor, { name: "YAMAHA HANDLE GRIP FZ", salePrice: 25000, openingStock: 4 });
  await createProduct(actor, { name: "Clutch Lever", salePrice: 30000 });
  for (const q of ["Hundle, handel, hendel", "hundle", "হ্যান্ডেল", "grip handel"]) {
    const r = await listProducts(actor.shopId, { q });
    assert.ok(r.count >= 1, q);
    assert.ok(r.rows.every((p) => /handle/i.test(p.name)), q);
  }
  const page = await listProducts(actor.shopId, { q: "handle", limit: 1, offset: 1 });
  assert.equal(page.count, 2);
  assert.equal(page.rows.length, 1);
});
