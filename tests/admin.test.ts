import { test } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { adminFromToken, armAdmin, checkAdminLogin, endAdminSession, newAdminSession, setupAdminPassword } from "@/server/admin";

test("সুপার অ্যাডমিন: সময়ের মধ্যে একবারই পাসওয়ার্ড দেওয়া যায়, তারপর লগইন", async () => {
  const email = `Admin${Date.now()}@Example.com`;
  await assert.rejects(setupAdminPassword(email, "long-password-1", "long-password-1"), /চালু নেই/);
  const a = await armAdmin(email);
  assert.equal(a.email, email.toLowerCase());
  await assert.rejects(setupAdminPassword(email, "short", "short"), /১০|10/);
  await assert.rejects(setupAdminPassword(email, "long-password-1", "long-password-2"), /একই/);
  const id = await setupAdminPassword(` ${email.toUpperCase()} `, "long-password-1", "long-password-1");
  assert.equal(id, a.id);
  // দ্বিতীয়বার আর হবে না (কেউ পরে ঢুকে পাসওয়ার্ড বদলাতে পারবে না)
  await assert.rejects(setupAdminPassword(email, "other-password-9", "other-password-9"), /চালু নেই/);

  assert.equal(await checkAdminLogin(email, "wrong-password"), null);
  assert.equal((await checkAdminLogin(email, "long-password-1"))?.id, a.id);
  assert.equal(await checkAdminLogin("nobody@example.com", "long-password-1"), null);

  const token = await newAdminSession(a.id);
  assert.equal((await adminFromToken(token))?.id, a.id);
  await endAdminSession(token);
  assert.equal(await adminFromToken(token), null);

  // আবার চালু করলে পুরোনো পাসওয়ার্ড আর সেশন বাতিল
  const t2 = await newAdminSession(a.id);
  await armAdmin(email);
  assert.equal(await adminFromToken(t2), null);
  assert.equal(await checkAdminLogin(email, "long-password-1"), null);
});

test("সুপার অ্যাডমিন: সময় পার হলে পাসওয়ার্ড দেওয়া যায় না", async () => {
  const email = `late${Date.now()}@example.com`;
  const a = await armAdmin(email);
  await db.update(schema.superAdmins).set({ setupUntil: new Date(Date.now() - 1000) }).where(eq(schema.superAdmins.id, a.id));
  await assert.rejects(setupAdminPassword(email, "long-password-1", "long-password-1"), /চালু নেই/);
});
