import { test } from "node:test";
import assert from "node:assert/strict";
import { importParties, listParties } from "@/server/parties";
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
