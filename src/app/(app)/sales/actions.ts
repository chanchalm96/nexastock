"use server";

import { revalidatePath } from "next/cache";
import { actionCtx, run } from "@/lib/auth";
import { voidSale } from "@/server/sales";

export async function voidSaleAction(id: string) {
  return run(async () => {
    const c = await actionCtx("deleteRecords");
    await voidSale({ shopId: c.shop.id, userId: c.user.id }, id);
    revalidatePath(`/sales/${id}`);
    revalidatePath("/sales");
  });
}
