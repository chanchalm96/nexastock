import { test } from "node:test";
import assert from "node:assert/strict";
import { importParties, listParties, previewPartyImport } from "@/server/parties";
import { newShop } from "./helpers";

test("Excel থেকে কাস্টমার/সাপ্লায়ার, আগের বাকিসহ", async () => {
  const { actor } = await newShop();
  const r = await importParties(actor, [
    { type: "customer", name: "রহিম মোটরস", phone: "01811111111", amount: 250000 },
    { type: "supplier", name: "ঢাকা পার্টস", phone: "01922222222", amount: 1000000 },
    { type: "customer", name: "অগ্রিম দেওয়া কাস্টমার", amount: 50000, side: "payable" },
    { type: "customer", name: "দুইবার", phone: "01811111111" },
    { type: "customer", name: "" },
    { type: "customer", name: "ভুল ফোন", phone: "12345" },
  ]);
  assert.deepEqual([r.created, r.skipped], [4, 2]);
  assert.equal(r.errors.length, 2);
  const l = await listParties(actor.shopId, {});
  assert.equal(l.receivable, 250000);
  assert.equal(l.payable, 1050000);
  const again = await importParties(actor, [{ type: "customer", name: "রহিম", phone: "+8801811111111", amount: 1 }]);
  assert.equal(again.created, 0);
});

test("কাস্টমারের ইমেইল আর ক্যাটাগরি, ক্যাটাগরি দিয়ে ছাঁকা", async () => {
  const { createParty, updateParty, listParties, partyCategories, partyCategorySuggestions, importParties } = await import("@/server/parties");
  const { newShop } = await import("./helpers");
  const { actor } = await newShop("bike_parts");
  const a = await createParty(actor, { type: "customer", name: "রহিম মেকানিক", email: " Rahim@Example.com ", category: "মেকানিক" });
  assert.equal(a.email, "rahim@example.com");
  await createParty(actor, { type: "customer", name: "করিম", category: "পাইকারি" });
  await assert.rejects(createParty(actor, { type: "customer", name: "ভুল", email: "not-an-email" }), /ইমেইল/);
  assert.equal((await listParties(actor.shopId, { category: "মেকানিক" })).rows.length, 1);
  assert.equal((await listParties(actor.shopId, { q: "rahim@example" })).rows.length, 1);
  assert.deepEqual(await partyCategories(actor.shopId), ["পাইকারি", "মেকানিক"]);
  const up = await updateParty(actor, a.id, { type: "customer", name: "রহিম মেকানিক", category: "" });
  assert.equal(up.category, null);
  // মেকানিক শুধু পার্টসের দোকানে
  assert.ok((await partyCategorySuggestions(actor.shopId, "bike_parts")).includes("মেকানিক"));
  const other = await newShop("clothing");
  assert.ok(!(await partyCategorySuggestions(other.actor.shopId, "clothing")).includes("মেকানিক"));
  const r = await importParties(other.actor, [
    { type: "customer", name: "সুমি", email: "sumi@example.com", category: "খুচরা" },
    { type: "customer", name: "রুমা", email: "bad", category: "" },
  ]);
  assert.equal(r.created, 2);
  assert.equal(r.errors.length, 1);
  assert.deepEqual(await partyCategories(other.actor.shopId), ["খুচরা"]);
});

test("HishabPati-র ফাইল আবার দিলে দুইবার হয় না, Cash Sale বাদ", async () => {
  const { actor } = await newShop();
  const rows = [
    { type: "customer" as const, name: "Cash Sale" },
    { type: "customer" as const, name: "Global Auto", amount: 120000 },
    { type: "supplier" as const, name: "Global Auto", amount: 50000 },
    { type: "customer" as const, name: "global  auto" },
  ];
  const r = await importParties(actor, rows);
  assert.deepEqual([r.created, r.skipped], [2, 2]);
  const again = await importParties(actor, rows);
  assert.equal(again.created, 0);
  const pre = await previewPartyImport(actor.shopId, rows.slice(1));
  assert.equal(pre.existing, 3);
});
