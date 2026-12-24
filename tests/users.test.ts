import { test } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { addMember, listMembers, updateMember, resetMemberPassword, recordSubscriptionPayment } from "@/server/users";
import { subscriptionState } from "@/lib/plans";
import { newShop } from "./helpers";

const rndPhone = () => `019${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;

test("ইউজার যোগ, রোল, বন্ধ, সীমা", async () => {
  const { actor } = await newShop();
  const p1 = rndPhone();
  const r = await addMember(actor, { name: "করিম", phone: p1, password: "123456", role: "staff" });
  assert.equal(r.existing, false);
  await assert.rejects(addMember(actor, { name: "করিম", phone: p1, password: "123456", role: "staff" }), /আগেই/);
  await addMember(actor, { name: "রহিম", phone: rndPhone(), password: "123456", role: "manager" });
  // ট্রায়ালে ৩ জন পর্যন্ত (মালিকসহ)
  await assert.rejects(addMember(actor, { name: "আরেকজন", phone: rndPhone(), password: "123456", role: "staff" }), /সর্বোচ্চ/);

  await updateMember(actor, r.user.id, { active: false });
  await addMember(actor, { name: "আরেকজন", phone: rndPhone(), password: "123456", role: "staff" });
  const members = await listMembers(actor.shopId);
  assert.equal(members.filter((m) => m.active).length, 3);

  await assert.rejects(updateMember(actor, actor.userId, { role: "staff" }), /নিজের/);
  await resetMemberPassword(actor, r.user.id, "abcdef");
});

test("একজন মালিক থাকতেই হবে, অন্য দোকানের ইউজারের পাসওয়ার্ড বদলানো যায় না", async () => {
  const a = await newShop();
  const b = await newShop();
  const shared = rndPhone();
  const m = await addMember(a.actor, { name: "শেয়ার", phone: shared, password: "123456", role: "owner" });
  const again = await addMember(b.actor, { name: "", phone: shared, role: "staff" });
  assert.equal(again.existing, true);
  await assert.rejects(resetMemberPassword(b.actor, m.user.id, "zzzzzz"), /অন্য দোকানেও/);
  // a-তে দুজন মালিক, একজনকে নামানো যায়
  await updateMember(a.actor, m.user.id, { role: "manager" });
});

test("সাবস্ক্রিপশন পেমেন্টে মেয়াদ বাড়ে", async () => {
  const { shop, user } = await newShop();
  const p = await recordSubscriptionPayment({ userId: user.id, adminId: null }, { shopId: shop.id, plan: "business", months: 3, amount: 149700, method: "bkash", reference: "TX1" });
  const [s] = await db.select().from(schema.shops).where(eq(schema.shops.id, shop.id));
  assert.equal(s.plan, "business");
  // ট্রায়ালের ৩০ দিনের পর থেকে ৩ মাস
  assert.ok(+p.paidUntil - +shop.trialEndsAt! > 85 * 86400000);
  assert.equal(subscriptionState(s).status, "active");
});
