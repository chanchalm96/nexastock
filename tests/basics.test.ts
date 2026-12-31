import { test } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { money, parseMoney, normalizePhone, toBn } from "@/lib/format";
import { subscriptionState } from "@/lib/plans";
import { newShop } from "./helpers";

test("টাকা ফরম্যাট", () => {
  assert.equal(parseMoney("১২৫.৫"), 12550);
  assert.equal(parseMoney("1,250"), 125000);
  assert.equal(money(12345678), toBn("1,23,456.78"));
  assert.equal(money(100000, { bn: false }), "1,000");
  assert.equal(normalizePhone("+8801712345678"), "01712345678");
  assert.equal(normalizePhone("০১৭১২৩৪৫৬৭৮"), "01712345678");
  assert.equal(normalizePhone("12345"), null);
});

test("সাবস্ক্রিপশনের অবস্থা", () => {
  const now = new Date("2026-12-22T00:00:00Z");
  const day = 86400000;
  assert.equal(subscriptionState({ plan: "trial", trialEndsAt: new Date(+now + 3 * day), paidUntil: null }, now).status, "trial");
  assert.equal(subscriptionState({ plan: "trial", trialEndsAt: new Date(+now - 3 * day), paidUntil: null }, now).status, "grace");
  assert.equal(subscriptionState({ plan: "trial", trialEndsAt: new Date(+now - 30 * day), paidUntil: null }, now).status, "expired");
  assert.equal(subscriptionState({ plan: "starter", trialEndsAt: new Date(+now - 30 * day), paidUntil: new Date(+now + day) }, now).status, "active");
});

test("নতুন দোকানে ব্যবসার ধরন অনুযায়ী ঘর তৈরি হয়", async () => {
  const { shop } = await newShop("bike_parts");
  const fields = await db.select().from(schema.productFields).where(eq(schema.productFields.shopId, shop.id));
  assert.deepEqual(fields.map((f) => f.key).sort(), ["bike_model", "brand", "part_no", "rack"]);
  const { shop: s2 } = await newShop("pharmacy");
  const f2 = await db.select().from(schema.productFields).where(eq(schema.productFields.shopId, s2.id));
  assert.ok(f2.some((f) => f.key === "expiry" && f.type === "date"));
});
