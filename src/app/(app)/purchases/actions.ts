"use server";

import { revalidatePath } from "next/cache";
import { actionCtx, run } from "@/lib/auth";
import { voidPurchase } from "@/server/purchases";

export async function voidPurchaseAction(id: string) {
  return run(async () => {
    const c = await actionCtx("deleteRecords");
    await voidPurchase({ shopId: c.shop.id, userId: c.user.id }, id);
    revalidatePath(`/purchases/${id}`);
    revalidatePath("/purchases");
  });
}
