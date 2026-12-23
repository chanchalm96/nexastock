import { test } from "node:test";
import assert from "node:assert/strict";
import { createProduct } from "@/server/products";
import { cleanRead, matchLines } from "@/server/photo-sales";
import { newShop } from "./helpers";

test("AI-এর উত্তর পরিষ্কার: বাংলা অঙ্ক, পয়সা, ভুল তারিখ আর খালি লাইন বাদ", () => {
  const r = cleanRead({
    date: "2099-01-01",
    lines: [
      { text: "WD-40", en: "WD-40", qty: "১", amount: "২৫০" },
      { text: "FZ ক্লাচ প্লেট", en: "FZ clutch plate", qty: 2, amount: 1700 },
      { text: "", en: "", qty: 1, amount: 10 },
      { text: "চেইন", en: "chain", qty: 0, amount: "abc" },
    ],
  });
  assert.equal(r.date, null);
  assert.equal(r.lines.length, 3);
  assert.deepEqual(r.lines[0], { text: "WD-40", en: "WD-40", qty: 1, amount: 25000 });
  assert.equal(r.lines[1].qty, 2);
  assert.equal(r.lines[1].amount, 170000);
  assert.equal(r.lines[2].qty, 1);
  assert.equal(r.lines[2].amount, 0);
  assert.equal(cleanRead({ date: "2026-12-22", lines: [] }).date, "2026-12-22");
  assert.deepEqual(cleanRead("junk"), { date: null, lines: [] });
});

test("খাতার লাইন প্রোডাক্টের সাথে মেলে (বাংলা বা ইংরেজি), অন্য দোকানের না", async () => {
  const { actor } = await newShop();
  const other = await newShop();
  await createProduct(other.actor, { name: "Clutch Plate FZ", salePrice: 85000 });
  const p = await createProduct(actor, { name: "Clutch Plate FZ", salePrice: 85000 });
  await createProduct(actor, { name: "ব্রেক শু", salePrice: 30000 });
  const m = await matchLines(actor.shopId, [
    { text: "FZ ক্লাচ প্লেট", en: "FZ clutch plate", qty: 1, amount: 85000 },
    { text: "ব্রেক শু পালসার", en: "brake shoe pulsar", qty: 1, amount: 30000 },
    { text: "অজানা জিনিস", en: "unknown thing", qty: 1, amount: 100 },
  ]);
  assert.equal(m[0].candidates[0]?.id, p.id);
  assert.equal(m[0].candidates.length, 1);
  assert.equal(m[1].candidates[0]?.name, "ব্রেক শু");
  assert.equal(m[2].candidates.length, 0);
});
