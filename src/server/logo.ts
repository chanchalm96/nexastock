import { t } from "@/lib/i18n";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { ActionError } from "./errors";
import type { Actor } from "./types";
import type { LogoCrop } from "@/db/schema";

const MAX_CHARS = 200_000; // ছোট করা ছবি, ~১৫০ KB

export async function getLogo(shopId: string): Promise<string | null> {
  const [r] = await db.select({ data: schema.shopLogos.data }).from(schema.shopLogos).where(eq(schema.shopLogos.shopId, shopId));
  return r?.data ?? null;
}

// মেনুর দোকানের ছবির জন্য শুধু কবে বদলেছে (পুরো ছবি পাতায় যায় না)
export async function logoVersion(shopId: string): Promise<number | null> {
  const [r] = await db.select({ at: schema.shopLogos.updatedAt }).from(schema.shopLogos).where(eq(schema.shopLogos.shopId, shopId));
  return r ? r.at.getTime() : null;
}

// data URL হিসেবে লোগো রাখা; null দিলে মুছে যায়
export async function setLogo(actor: Actor, data: string | null) {
  if (data === null) {
    await db.delete(schema.shopLogos).where(eq(schema.shopLogos.shopId, actor.shopId));
    return;
  }
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(data)) throw new ActionError(t("ছবিটা PNG বা JPG হতে হবে"));
  if (data.length > MAX_CHARS) throw new ActionError(t("ছবিটা অনেক বড়, ছোট ছবি দিন"));
  await db
    .insert(schema.shopLogos)
    .values({ shopId: actor.shopId, data, updatedAt: new Date() })
    .onConflictDoUpdate({ target: schema.shopLogos.shopId, set: { data, updatedAt: new Date() } });
  await setLogoCrop(actor, null); // নতুন লোগোতে আগের কাটা অংশ মেলে না
}

export function cleanCrop(c: unknown): LogoCrop | null {
  if (!c || typeof c !== "object") return null;
  const o = c as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(Math.min(1, Math.max(0, v)) * 10000) / 10000 : NaN);
  const r = { x: n(o.x), y: n(o.y), w: n(o.w), h: n(o.h) };
  if (Object.values(r).some(Number.isNaN) || r.w < 0.02 || r.h < 0.02) return null;
  r.x = Math.min(r.x, 1 - r.w);
  r.y = Math.min(r.y, 1 - r.h);
  return r;
}

// দোকানের ছবি হিসেবে লোগোর কোন অংশ দেখাবে; null = পুরো লোগো
export async function setLogoCrop(actor: Actor, crop: unknown) {
  const [old] = await db.select({ settings: schema.shops.settings }).from(schema.shops).where(eq(schema.shops.id, actor.shopId));
  if (!old) return;
  await db
    .update(schema.shops)
    .set({ settings: { ...old.settings, logoCrop: cleanCrop(crop) } })
    .where(eq(schema.shops.id, actor.shopId));
}
