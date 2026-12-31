import { db, schema } from "@/db";
import { businessType, DEFAULT_EXPENSE_CATEGORIES } from "./business-types";
import { TRIAL_DAYS } from "./plans";

// নতুন দোকান খোলা: দোকান, মালিক মেম্বার, ব্যবসার ধরন অনুযায়ী ঘর ও ক্যাটাগরি
export async function createShop(input: {
  name: string;
  businessType: string;
  phone: string;
  ownerId: string;
}) {
  const bt = businessType(input.businessType);
  return db.transaction(async (tx) => {
    const [shop] = await tx
      .insert(schema.shops)
      .values({
        name: input.name,
        businessType: bt.id,
        phone: input.phone,
        plan: "trial",
        trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 86400000),
        settings: { printSize: "80mm", banglaDigits: true },
      })
      .returning();
    await tx.insert(schema.shopMembers).values({ shopId: shop.id, userId: input.ownerId, role: "owner" });
    if (bt.fields.length) {
      await tx.insert(schema.productFields).values(
        bt.fields.map((f, i) => ({
          shopId: shop.id,
          key: f.key,
          label: f.label,
          type: f.type,
          options: f.options ?? null,
          searchable: f.searchable ?? true,
          sort: i,
        })),
      );
    }
    if (bt.categories.length) {
      await tx.insert(schema.categories).values(bt.categories.map((name) => ({ shopId: shop.id, name })));
    }
    await tx
      .insert(schema.expenseCategories)
      .values(DEFAULT_EXPENSE_CATEGORIES.map((name) => ({ shopId: shop.id, name })));
    return shop;
  });
}
