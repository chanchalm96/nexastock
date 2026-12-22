import { actionCtx } from "@/lib/auth";
import { createPurchase, type PurchaseInput } from "@/server/purchases";
import { json } from "../_util";

export async function POST(req: Request) {
  return json(async () => {
    const ctx = await actionCtx("purchase");
    const input = (await req.json()) as PurchaseInput;
    const p = await createPurchase({ shopId: ctx.shop.id, userId: ctx.user.id }, input);
    return { id: p.id, billNo: p.billNo, total: p.total, due: p.due };
  });
}
