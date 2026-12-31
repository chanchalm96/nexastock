"use server";

import { revalidatePath } from "next/cache";
import { actionCtx, run } from "@/lib/auth";
import { cancelOrder, getOrder } from "@/server/orders";

export async function cancelOrderAction(id: string, refundMethod: string | null) {
  return run(async () => {
    const c = await actionCtx("sell");
    const o = await getOrder(c.shop.id, id);
    if (o?.order.kind === "purchase") await actionCtx("purchase");
    const r = await cancelOrder({ shopId: c.shop.id, userId: c.user.id }, id, refundMethod ? { method: refundMethod } : null);
    revalidatePath(`/orders/${id}`);
    revalidatePath("/orders");
    return r;
  });
}
