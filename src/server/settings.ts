import { t } from "@/lib/i18n";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { ShopSettings } from "@/db/schema";
import { ActionError } from "./errors";
import type { Actor } from "./types";
import { logActivity } from "./activity";

async function updateShopInner(
  actor: Actor,
  input: { name: string; phone?: string; address?: string; settings: ShopSettings },
) {
  const name = input.name.trim();
  if (!name) throw new ActionError(t("দোকানের নাম লিখুন"));
  const [old] = await db.select().from(schema.shops).where(eq(schema.shops.id, actor.shopId));
  // দোকানের ছবির অংশ আলাদা অ্যাকশনে বদলায়
  if (input.settings) delete (input.settings as { logoCrop?: unknown }).logoCrop;
  await db
    .update(schema.shops)
    .set({
      name,
      phone: input.phone?.trim() || null,
      address: input.address?.trim() || null,
      settings: {
        ...old.settings,
        ...input.settings,
        ...(input.settings.invoiceTerms !== undefined ? { invoiceTerms: String(input.settings.invoiceTerms).slice(0, 600) } : {}),
        ...(input.settings.invoiceFooter !== undefined ? { invoiceFooter: String(input.settings.invoiceFooter).slice(0, 200) } : {}),
        ...(input.settings.showSignature !== undefined ? { showSignature: !!input.settings.showSignature } : {}),
        ...(input.settings.allowBelowCost !== undefined ? { allowBelowCost: !!input.settings.allowBelowCost } : {}),
        ...(input.settings.staffSeeCost !== undefined ? { staffSeeCost: !!input.settings.staffSeeCost } : {}),
        ...(input.settings.blockNoStock !== undefined ? { blockNoStock: !!input.settings.blockNoStock } : {}),
        ...(input.settings.modelGroups !== undefined
          ? {
              modelGroups: (Array.isArray(input.settings.modelGroups) ? input.settings.modelGroups : [])
                .map((l) => String(l).replace(/\s+/g, " ").trim().slice(0, 200))
                .filter(Boolean)
                .slice(0, 40),
            }
          : {}),
        ...(input.settings.defaultLowStock !== undefined
          ? { defaultLowStock: Number(input.settings.defaultLowStock) > 0 ? Number(input.settings.defaultLowStock) : null }
          : {}),
        ...(input.settings.printSize !== undefined && !["58mm", "80mm", "a5", "a4"].includes(input.settings.printSize) ? { printSize: "80mm" as const } : {}),
      },
    })
    .where(eq(schema.shops.id, actor.shopId));
}

export async function updateShop(actor: Actor, input: { name: string; phone?: string; address?: string; settings: ShopSettings }) {
  await updateShopInner(actor, input);
  await logActivity(actor, "settings", "দোকানের তথ্য/সেটিংস বদলানো হয়েছে");
}
