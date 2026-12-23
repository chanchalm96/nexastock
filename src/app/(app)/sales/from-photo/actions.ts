"use server";

import { actionCtx, run } from "@/lib/auth";
import { saveAliases } from "@/server/product-match";

// খাতার লেখা আর মালিকের বাছা প্রোডাক্ট, পরেরবার নিজে মেলানোর জন্য
export async function saveAliasesAction(pairs: { text: string; productId: string }[]) {
  return run(async () => {
    const c = await actionCtx("sell");
    return saveAliases({ shopId: c.shop.id, userId: c.user.id }, pairs);
  });
}
