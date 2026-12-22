import { actionCtx } from "@/lib/auth";
import { createSaleReturn, type ReturnInput } from "@/server/returns";
import { json } from "../_util";

export async function POST(req: Request) {
  return json(async () => {
    const ctx = await actionCtx("sell");
    const input = (await req.json()) as ReturnInput;
    const r = await createSaleReturn({ shopId: ctx.shop.id, userId: ctx.user.id }, input);
    return { id: r.id, returnNo: r.returnNo, total: r.total, refund: r.refund };
  });
}
