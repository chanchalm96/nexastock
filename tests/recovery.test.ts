import { test } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { createRecoveryCode, hasRecoveryCode, resetWithRecoveryCode } from "@/server/recovery";
import { getLogo, setLogo } from "@/server/logo";
import { newShop } from "./helpers";

test("রিকভারি কোড দিয়ে নতুন পাসওয়ার্ড, কোড একবারই চলে", async () => {
  const { user, actor } = await newShop();
  await db.update(schema.users).set({ passwordHash: await bcrypt.hash("old-pass", 10) }).where(eq(schema.users.id, user.id));
  await db.insert(schema.sessions).values({ id: "s" + Date.now() + Math.random(), userId: user.id, shopId: actor.shopId, expiresAt: new Date(Date.now() + 86400000) });

  await assert.rejects(createRecoveryCode(user.id, "wrong"), /মিলছে না/);
  assert.equal(await hasRecoveryCode(user.id), false);
  const code = await createRecoveryCode(user.id, "old-pass");
  assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal(await hasRecoveryCode(user.id), true);

  await assert.rejects(resetWithRecoveryCode(user.phone, "AAAA-BBBB-CCCC", "new-pass"), /মিলছে না/);
  // ছোট হাতে আর ফাঁকা দিলেও চলে
  await resetWithRecoveryCode(user.phone, ` ${code.toLowerCase().replace(/-/g, " ")} `, "new-pass");
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, user.id));
  assert.ok(await bcrypt.compare("new-pass", u.passwordHash));
  assert.equal(u.recoveryHash, null);
  const sessions = await db.select().from(schema.sessions).where(eq(schema.sessions.userId, user.id));
  assert.equal(sessions.length, 0);
  await assert.rejects(resetWithRecoveryCode(user.phone, code, "again-pass"), /মিলছে না/);
});

test("লোগো রাখা, বদলানো, মোছা; ভুল ফাইল নেয় না", async () => {
  const { actor } = await newShop();
  const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  await setLogo(actor, png);
  assert.equal(await getLogo(actor.shopId), png);
  await setLogo(actor, png.replace("iVBOR", "iVBOX"));
  assert.notEqual(await getLogo(actor.shopId), png);
  await assert.rejects(setLogo(actor, "data:text/html;base64,PHNjcmlwdD4="), /PNG/);
  await assert.rejects(setLogo(actor, `data:image/png;base64,${"A".repeat(250_000)}`), /বড়/);
  await setLogo(actor, null);
  assert.equal(await getLogo(actor.shopId), null);
});
