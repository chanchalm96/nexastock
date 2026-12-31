import { test } from "node:test";
import assert from "node:assert/strict";
import { rankProducts, productWords, toLatinWords } from "@/lib/bn-match";
import { createProduct } from "@/server/products";
import { matchLines } from "@/server/photo-sales";
import { quickProductSearch } from "@/server/sales";
import { saveAliases } from "@/server/product-match";
import { newShop } from "./helpers";

const NAMES = [
  "YAMAHA MOBIL FILTER FZ",
  "AHK Apache RTR Mobil Filter",
  "YAMAHA BALL RACER R-15 V3",
  "YAMAHA BALL RACER FZ V3",
  "AHK Yamaha Ball Racer Set FZ",
  "Suzuki Ball Racer (Gixxer)",
  "YAMAHA FRONT BRAKE PAD FZS V3/MT-15",
  "AHK Brake Shoe Gixxer 150",
  "MAHLE Plug Boro",
  "MAHLE Plug Chuto",
  "WD-40D",
  "Suzuki Chessis Bosh (FI)",
];
const items = NAMES.map((n) => ({ n, w: productWords(n) }));
const top = (q: string) => rankProducts(q, items, (i) => i.w, { limit: 3 }).map((x) => x.item.n);

test("বাংলা লেখা ইংরেজি প্রোডাক্টে মেলে", () => {
  assert.deepEqual(toLatinWords("সু: ব্রেক প্যাড"), ["suzuki", "brake", "pad"]);
  assert.equal(top("FZ মবিল ফি:")[0], "YAMAHA MOBIL FILTER FZ");
  assert.equal(top("এপাচি মবিল ফিল্টার")[0], "AHK Apache RTR Mobil Filter");
  assert.equal(top("জিক্সার ব্রেক শু")[0], "AHK Brake Shoe Gixxer 150");
  assert.equal(top("বড় প্লাগ")[0], "MAHLE Plug Boro");
  assert.equal(top("WD-40")[0], "WD-40D");
  assert.equal(top("ঐ চেসিস বুশ FI")[0], "Suzuki Chessis Bosh (FI)");
});

test("MT আর R15 একই মাল, B3 মানে V3", () => {
  assert.equal(top("MT বল রেসার")[0], "YAMAHA BALL RACER R-15 V3");
  assert.equal(top("FZ B3 বল রেসার")[0], "YAMAHA BALL RACER FZ V3");
  assert.equal(top("R15 ব্রেক প্যাড")[0], "YAMAHA FRONT BRAKE PAD FZS V3/MT-15");
  // ভিন্ন জিনিস ("ball"/"all", "racer"/"rocker") গুলিয়ে ফেলে না
  assert.ok(!top("সু: ক্যাবল AHK").includes("Suzuki Ball Racer (Gixxer)"));
});

test("খাতার লাইন মেলানো, মালিকের মেলানো মনে রাখা, বাংলায় সার্চ", async () => {
  const { actor } = await newShop();
  const ids: Record<string, string> = {};
  for (const name of NAMES) ids[name] = (await createProduct(actor, { name, salePrice: 10000 })).id;
  const r = await matchLines(actor.shopId, [{ text: "FZ মবিল ফি:", en: "FZ mobil filter", qty: 1, amount: 70000 }, { text: "ইয়া: মুগল", en: "yamaha mugal", qty: 1, amount: 115000 }], false);
  assert.equal(r[0].candidates[0].id, ids["YAMAHA MOBIL FILTER FZ"]);
  assert.equal(r[0].via, "match");
  assert.ok((r[0].candidates[0].score ?? 0) > 0.9);
  await saveAliases(actor, [{ text: "ইয়া: মুগল", productId: ids["AHK Yamaha Ball Racer Set FZ"] }]);
  const again = await matchLines(actor.shopId, [{ text: "ইয়া মুগল", en: "", qty: 1, amount: 1 }], false);
  assert.equal(again[0].via, "alias");
  assert.equal(again[0].candidates[0].id, ids["AHK Yamaha Ball Racer Set FZ"]);
  const s = await quickProductSearch(actor.shopId, "ব্রেক শু", 5);
  assert.equal(s[0]?.name, "AHK Brake Shoe Gixxer 150");
});
