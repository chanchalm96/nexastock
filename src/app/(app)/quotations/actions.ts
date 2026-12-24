"use server";

import { revalidatePath } from "next/cache";
import { actionCtx, run } from "@/lib/auth";
import { cancelQuotation } from "@/server/quotations";

export async function cancelQuotationAction(id: string) {
  return run(async () => {
    const c = await actionCtx("sell");
    await cancelQuotation({ shopId: c.shop.id, userId: c.user.id }, id);
    revalidatePath(`/quotations/${id}`);
    revalidatePath("/quotations");
  });
}
