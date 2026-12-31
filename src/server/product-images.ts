import { t } from "@/lib/i18n";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { ActionError } from "./errors";
import type { Actor } from "./types";

const MAX_CHARS = 250_000; // ব্রাউজারে ৬০০px-এ ছোট করা ছবি
const I = schema.productImages;

export async function getProductImage(shopId: string, productId: string): Promise<string | null> {
  const [r] = await db.select({ data: I.data }).from(I).where(and(eq(I.shopId, shopId), eq(I.productId, productId)));
  return r?.data ?? null;
}

// data URL হিসেবে ছবি রাখা; null দিলে মুছে যায়
export async function setProductImage(actor: Actor, productId: string, data: string | null) {
  const P = schema.products;
  const [p] = await db.select({ id: P.id }).from(P).where(and(eq(P.id, productId), eq(P.shopId, actor.shopId)));
  if (!p) throw new ActionError(t("প্রোডাক্ট পাওয়া যায়নি"));
  if (data === null) {
    await db.delete(I).where(and(eq(I.shopId, actor.shopId), eq(I.productId, productId)));
    return;
  }
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(data)) throw new ActionError(t("ছবিটা PNG বা JPG হতে হবে"));
  if (data.length > MAX_CHARS) throw new ActionError(t("ছবিটা অনেক বড়, ছোট ছবি দিন"));
  await db
    .insert(I)
    .values({ productId, shopId: actor.shopId, data, updatedAt: new Date() })
    .onConflictDoUpdate({ target: I.productId, set: { data, updatedAt: new Date() } });
}
