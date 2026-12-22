// ডেমো দোকান: npm run db:seed
// লগইন: 01700000000 / demo1234
import { eq } from "drizzle-orm";
import { db, schema } from "../src/db";
import { createShop } from "../src/lib/shop";
import { createProduct } from "../src/server/products";
import bcrypt from "bcryptjs";

async function main() {
  const phone = "01700000000";
  const [exists] = await db.select().from(schema.users).where(eq(schema.users.phone, phone));
  if (exists) {
    console.log("ডেমো দোকান আগেই আছে");
    process.exit(0);
  }
  const [user] = await db
    .insert(schema.users)
    .values({ name: "চানচল", phone, passwordHash: await bcrypt.hash("demo1234", 10) })
    .returning();
  const shop = await createShop({ name: "ডেমো বাইক পার্টস", businessType: "bike_parts", phone, ownerId: user.id });
  const actor = { shopId: shop.id, userId: user.id };
  const items: [string, string, string, string, number, number, number][] = [
    ["ক্লাচ প্লেট সেট", "CP-R15", "R15 V3, MT15", "Yamaha", 1850, 2200, 6],
    ["ব্রেক শু (সামনে)", "BS-PUL", "Pulsar 150, Pulsar NS", "Bajaj", 380, 520, 14],
    ["স্পার্ক প্লাগ", "SP-CR7", "FZ, R15, Gixxer", "NGK", 220, 320, 40],
    ["চেইন স্প্রকেট কিট", "CK-FZ25", "FZ25, FZS 25", "Yamaha", 2650, 3200, 3],
    ["এয়ার ফিল্টার", "AF-GIX", "Gixxer 155, Gixxer SF", "Suzuki", 450, 650, 8],
    ["ইঞ্জিন অয়েল 10W-40 (১ লিটার)", "OIL-1040", "সব বাইক", "Motul", 780, 950, 25],
    ["হেডলাইট বাল্ব", "HL-H4", "Apache RTR, Pulsar", "Philips", 260, 380, 2],
  ];
  for (const [name, code, model, brand, buy, sell, stock] of items) {
    await createProduct(actor, {
      name,
      code,
      purchasePrice: buy * 100,
      salePrice: sell * 100,
      openingStock: stock,
      lowStock: 3,
      attributes: { bike_model: model, brand, part_no: `${code}-01` },
    });
  }
  console.log("ডেমো দোকান তৈরি। লগইন: 01700000000 / demo1234");
  process.exit(0);
}
main();
