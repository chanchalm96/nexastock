import { db, schema } from "@/db";
import { createShop } from "@/lib/shop";
import { randomBytes } from "node:crypto";

// প্রতিটা টেস্টের জন্য আলাদা দোকান (লোকাল ডাটাবেসে)
export async function newShop(type = "bike_parts") {
  const phone = `017${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  const [user] = await db
    .insert(schema.users)
    .values({ name: "টেস্ট", phone, passwordHash: "x" + randomBytes(4).toString("hex") })
    .returning();
  const shop = await createShop({ name: "টেস্ট দোকান", businessType: type, phone, ownerId: user.id });
  return { shop, user, actor: { shopId: shop.id, userId: user.id } };
}
