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

test("লেখায় গোনা থাকলে পরিমাণ সেটা, না থাকলে ১; মডেল নম্বর গোনা নয়", () => {
  const r = cleanRead({
    lines: [
      { text: "FZ ক্লাচ লিভার 2টা", en: "FZ clutch lever", qty: 1, amount: 600 },
      { text: "সু: ব্রেক প্যাড ৩ পিস", en: "Suzuki brake pad", amount: 900 },
      { text: "FZ V3 বল রেসার", en: "FZ V3 ball racer", qty: 1, amount: 1800 },
      { text: "R15 মবিল ফি:", en: "R15 mobil filter", amount: 700 },
    ],
  });
  assert.deepEqual(r.lines.map((l) => l.qty), [2, 3, 1, 1]);
  assert.equal(r.lines[0].amount, 60000);
});

test("AI-র উত্তর অন্য আকারে এলেও লাইন পড়ে", async () => {
  const { parseLoose } = await import("@/server/photo-sales");
  const a = cleanRead(parseLoose('```json\n[{"date":"2025-12-22","lines":[{"text":"WD40","en":"WD40","qty":1,"amount":"২৫০"}]}]\n```'));
  assert.equal(a.lines.length, 1);
  assert.equal(a.lines[0].amount, 25000);
  assert.equal(a.date, "2025-12-22");
  const b = cleanRead(parseLoose('Here: [{"item":"FZ mobil filter","price":700},{"name":"MT ball racer","total":2800}]'));
  assert.deepEqual(b.lines.map((l) => l.amount), [70000, 280000]);
  const c = cleanRead({ items: [{ Text: "ইয়া: ফ্লাশ", EN: "yamaha flash", Amount: 2250 }] });
  assert.equal(c.lines[0].en, "yamaha flash");
});

test("সার্চে স্টক থাকা মাল আগে, মালিকের শেখানো লেখা AI-কে যায়", async () => {
  const { quickProductSearch } = await import("@/server/sales");
  const { shopMatcher, saveAliases } = await import("@/server/product-match");
  const { actor } = await newShop();
  await createProduct(actor, { name: "AHK Discover Spocket", salePrice: 65000, openingStock: 0 });
  const many = await createProduct(actor, { name: "AHK Front Spocket FZ", salePrice: 65000, openingStock: 66 });
  await createProduct(actor, { name: "AHK Hayate Spocket", salePrice: 65000, openingStock: 2 });
  const r = await quickProductSearch(actor.shopId, "spocket");
  assert.deepEqual(r.map((x) => x.name), ["AHK Front Spocket FZ", "AHK Hayate Spocket", "AHK Discover Spocket"]);
  await saveAliases(actor, [{ text: "সু: প্যাকেট AHK", productId: many.id }]);
  const m = await shopMatcher(actor.shopId);
  assert.equal(m.rank("সু: প্যাকেট AHK")[0].row.id, many.id);
  assert.deepEqual(m.hints(), [{ text: "সু প্যাকেট ahk", name: "AHK Front Spocket FZ" }]);
});

test("খাতার চিহ্নসহ লেখা (raw) আলাদা থাকে, একই হলে বাদ", async () => {
  const { cleanRead } = await import("@/server/photo-sales");
  const r = cleanRead({ date: "", lines: [
    { text: "MT চেইন স্প্রকেট", raw: "MT চেইন স্প্রকেট", en: "MT chain sprocket", qty: 1, amount: 2250 },
    { text: "MT ইন্ডু ক্লাচ প্লেট", raw: "〃 ইন্ডু 〃", en: "MT indo clutch plate", qty: 1, amount: 850 },
  ] });
  assert.equal(r.lines[0].raw, undefined);
  assert.equal(r.lines[1].raw, "〃 ইন্ডু 〃");
  assert.equal(r.lines[1].text, "MT ইন্ডু ক্লাচ প্লেট");
});

test("একই পাতার দ্বিতীয় ছবি: আগের ছবির শেষ লাইন আবার এলে বাদ", async () => {
  const { dropOverlap } = await import("@/server/photo-sales");
  const L = (text: string, amount: number) => ({ text, en: text, qty: 1, amount });
  const prev = [{ text: "FZ লোয়ার ফিল্টার", amount: 80000 }, { text: "ইয়ামা: মবিল অয়েল", amount: 280000 }, { text: "MT বল রেসার", amount: 25000 }];
  // উপরের তিনটা আবার এসেছে (লেখা একটু অন্যভাবে), তারপর নতুন
  const got = dropOverlap(prev, [L("FZ লোয়ার ফিল্টার", 80000), L("ইয়ামাহা মবিল অয়েল", 280000), L("MT বল রেসার", 25000), L("MT স্প্রকেট", 65000)]);
  assert.deepEqual(got.map((l) => l.text), ["MT স্প্রকেট"]);
  // কিছু মেলেনি: সব থাকে
  assert.equal(dropOverlap(prev, [L("FZ স্প্রকেট", 25000)]).length, 1);
  // শুধু টাকা এক, লেখা আলাদা, একটা লাইন: বাদ যায় না
  assert.equal(dropOverlap(prev, [L("Pz ক্লাচ লিভার", 25000)]).length, 1);
});

test("ছবি পড়া পেছনে চলে: কাজের নম্বর, অন্য দোকান দেখতে পায় না, শেষ হলে ফল", async () => {
  const { startJob, jobState } = await import("@/server/photo-jobs");
  let finish!: (v: { n: number }) => void;
  const id = startJob("shop-a", "user-a", () => new Promise<{ n: number }>((r) => (finish = r)));
  assert.equal(jobState(id, "shop-a", "user-a").status, "working");
  assert.equal(jobState(id, "shop-b", "user-a").status, "missing");
  finish({ n: 7 });
  await new Promise((r) => setTimeout(r, 10));
  const st = jobState<{ n: number }>(id, "shop-a", "user-a");
  assert.equal(st.status, "done");
  assert.equal(st.status === "done" && st.result.n, 7);
  assert.equal(jobState(id, "shop-a", "user-a").status, "missing"); // একবার দেওয়ার পর মুছে যায়
  const { ActionError } = await import("@/server/errors");
  const bad = startJob("shop-a", "user-a", async () => { throw new ActionError("ছবিতে কোনো বিক্রির লাইন পাওয়া যায়নি"); });
  await new Promise((r) => setTimeout(r, 10));
  const e = jobState(bad, "shop-a", "user-a");
  assert.equal(e.status === "error" && e.error, "ছবিতে কোনো বিক্রির লাইন পাওয়া যায়নি");
});
