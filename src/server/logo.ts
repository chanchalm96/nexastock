import { t } from "@/lib/i18n";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { ActionError } from "./errors";
import type { Actor } from "./types";

const MAX_CHARS = 200_000; // ছোট করা ছবি, ~১৫০ KB

export async function getLogo(shopId: string): Promise<string | null> {
  const [r] = await db.select({ data: schema.shopLogos.data }).from(schema.shopLogos).where(eq(schema.shopLogos.shopId, shopId));
  return r?.data ?? null;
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
}
