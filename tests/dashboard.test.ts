import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { createProduct } from "@/server/products";
import { createSale } from "@/server/sales";
import { change, shopDashboard } from "@/server/dashboard";
import { adminOverview, adminShopDetail, adminShops, extendTrial, setShopSuspended, shopStatus } from "@/server/admin-stats";
import { newShop } from "./helpers";

test("দোকানের ড্যাশবোর্ড: আজকের বিক্রি, টাকা ঢোকা, স্টকের দাম, কম স্টক", async () => {
  const { actor } = await newShop();
  const p = await createProduct(actor, { name: "ব্রেক শু", salePrice: 50000, purchasePrice: 30000, openingStock: 3, lowStock: 5 });
  await createSale(actor, { clientKey: randomUUID(), items: [{ productId: p.id, qty: 1, price: 50000 }], payments: [{ method: "cash", amount: 50000 }] });
  const d = await shopDashboard(actor.shopId, 7);
  assert.equal(d.today.total, 50000);
  assert.equal(d.today.count, 1);
  assert.equal(d.series.length, 7);
  assert.equal(d.series[6].in, 50000);
  assert.equal(d.stock.value, 2 * 30000);
  assert.equal(d.stock.saleValue, 2 * 50000);
  assert.equal(d.low.length, 1);
  assert.equal(d.recent.length, 1);
  assert.equal(d.balances.cash, 50000);
  assert.equal((await shopDashboard(actor.shopId, 30)).series.length, 30);
  assert.equal(change(150, 100), 50);
  assert.equal(change(5, 0), null);
});

test("সুপার অ্যাডমিন: মালিকের নাম, ট্রায়াল বাড়ানো, দোকান বন্ধ করলে লগআউট", async () => {
  const { shop, user } = await newShop();
  const row = (await adminShops()).find((r) => r.shop.id === shop.id)!;
  assert.equal(row.ownerName, "টেস্ট");
  assert.equal(row.ownerPhone, user.phone);
  assert.equal(shopStatus(row.shop), "trial");

  const before = row.shop.trialEndsAt!.getTime();
  const until = await extendTrial(shop.id, 10);
  assert.ok(Math.abs(until.getTime() - before - 10 * 86400000) < 5000);
  await assert.rejects(extendTrial(shop.id, 0), /১ থেকে/);

  await db.insert(schema.sessions).values({ id: "adm" + randomUUID(), userId: user.id, shopId: shop.id, expiresAt: new Date(Date.now() + 86400000) });
  await setShopSuspended(shop.id, true);
  assert.equal((await db.select().from(schema.sessions).where(eq(schema.sessions.shopId, shop.id))).length, 0);
  const d = await adminShopDetail(shop.id);
  assert.equal(shopStatus(d!.shop), "suspended");
  assert.equal(d!.members.length, 1);
  await setShopSuspended(shop.id, false);
  assert.equal(shopStatus((await adminShopDetail(shop.id))!.shop), "trial");

  const o = await adminOverview();
  assert.ok(o.total >= 1);
  assert.equal(o.months.length, 6);
  assert.equal(o.signups.length, 30);
});
