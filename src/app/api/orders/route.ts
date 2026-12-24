import { withLang } from "@/lib/i18n-server";
import { can } from "@/lib/permissions";
import { actionCtx } from "@/lib/auth";
import { createOrder, type OrderInput } from "@/server/orders";
import { json } from "../_util";

// সেলস বা পারচেজ অর্ডার সেভ। একই client_key আবার এলে আগেরটাই ফেরত দেয়।
async function handlePOST(req: Request) {
  return json(async () => {
    const input = (await req.json()) as OrderInput;
    const ctx = await actionCtx(input.kind === "purchase" ? "purchase" : "sell");
    if (!can(ctx.role, "viewCost")) input.date = undefined;
    const r = await createOrder({ shopId: ctx.shop.id, userId: ctx.user.id }, input);
    const o = r.order;
    return { id: o.id, invoiceNo: o.orderNo, billNo: o.orderNo, total: o.total, due: 0, change: 0, duplicate: r.duplicate };
  });
}

export const POST = (req: Request) => withLang(() => handlePOST(req));
