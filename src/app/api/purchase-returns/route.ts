import { actionCtx } from "@/lib/auth";
import { createPurchaseReturn, type PurchaseReturnInput } from "@/server/purchase-returns";
import { json } from "../_util";

// সাপ্লায়ারকে মাল ফেরত। একই client_key আবার এলে আগেরটাই ফেরত দেয়।
export async function POST(req: Request) {
  return json(async () => {
    const ctx = await actionCtx("purchase");
    const input = (await req.json()) as PurchaseReturnInput;
    const r = await createPurchaseReturn({ shopId: ctx.shop.id, userId: ctx.user.id }, input);
    return { id: r.id, returnNo: r.returnNo, total: r.total, refund: r.refund };
  });
}
