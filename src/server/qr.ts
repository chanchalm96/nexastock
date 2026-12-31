// রসিদে দোকানের বিকাশ/নগদ/Bangla QR-এর ছবি (দোকান নিজের মার্চেন্ট QR-এর ছবি দেয়; কোনো পেমেন্ট সার্ভিসের সাথে যুক্ত নয়)
import { t } from "@/lib/i18n";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { ActionError } from "./errors";
import type { Actor } from "./types";
import { logActivity } from "./activity";

export type ShopQr = { data: string; label: string | null };

export async function getQr(shopId: string): Promise<ShopQr | null> {
  try {
    const [r] = await db.select({ data: schema.shopQr.data, label: schema.shopQr.label }).from(schema.shopQr).where(eq(schema.shopQr.shopId, shopId));
    return r ?? null;
  } catch {
    return null; // মাইগ্রেশনের আগে টেবিল না থাকলেও রসিদ চলবে
  }
}

export async function setQr(actor: Actor, data: string | null, label?: string | null) {
  if (data === null) {
    await db.delete(schema.shopQr).where(eq(schema.shopQr.shopId, actor.shopId));
    await logActivity(actor, "settings", "রসিদের QR সরানো হয়েছে");
    return;
  }
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(data)) throw new ActionError(t("ছবিটা PNG বা JPG হতে হবে"));
  if (data.length > 300_000) throw new ActionError(t("ছবিটা অনেক বড়, ছোট ছবি দিন"));
  const lbl = label?.trim().slice(0, 80) || null;
  await db
    .insert(schema.shopQr)
    .values({ shopId: actor.shopId, data, label: lbl })
    .onConflictDoUpdate({ target: schema.shopQr.shopId, set: { data, label: lbl, updatedAt: new Date() } });
  await logActivity(actor, "settings", "রসিদের QR বদলানো হয়েছে");
}
