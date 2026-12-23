import { withLang } from "@/lib/i18n-server";
import { can } from "@/lib/permissions";
import { actionCtx } from "@/lib/auth";
import { createSaleReturn, type ReturnInput } from "@/server/returns";
import { json } from "../_util";

async function handlePOST(req: Request) {
  return json(async () => {
    const ctx = await actionCtx("sell");
    const input = (await req.json()) as ReturnInput;
    if (!can(ctx.role, "viewCost")) input.date = undefined; // কর্মচারী শুধু আজকের তারিখে লেখে
    const r = await createSaleReturn({ shopId: ctx.shop.id, userId: ctx.user.id }, input);
    return { id: r.id, returnNo: r.returnNo, total: r.total, refund: r.refund };
  });
}

export const POST = (req: Request) => withLang(() => handlePOST(req));
