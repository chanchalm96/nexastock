import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { ShopSettings } from "@/db/schema";
import { ActionError } from "./errors";
import type { Actor } from "./types";

export async function updateShop(
  actor: Actor,
  input: { name: string; phone?: string; address?: string; settings: ShopSettings },
) {
  const name = input.name.trim();
  if (!name) throw new ActionError("দোকানের নাম লিখুন");
  const [old] = await db.select().from(schema.shops).where(eq(schema.shops.id, actor.shopId));
  await db
    .update(schema.shops)
    .set({
      name,
      phone: input.phone?.trim() || null,
      address: input.address?.trim() || null,
      settings: { ...old.settings, ...input.settings },
    })
    .where(eq(schema.shops.id, actor.shopId));
}
