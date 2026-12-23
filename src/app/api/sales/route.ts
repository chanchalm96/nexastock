import { withLang } from "@/lib/i18n-server";
import { can } from "@/lib/permissions";
import { actionCtx } from "@/lib/auth";
import { createSale, type SaleInput } from "@/server/sales";
import { json } from "../_util";

// বিক্রি সেভ। একই client_key আবার এলে আগের বিক্রিই ফেরত দেয়, তাই নেট কেটে গেলে নিশ্চিন্তে আবার পাঠানো যায়।
async function handlePOST(req: Request) {
  return json(async () => {
    const ctx = await actionCtx("sell");
    const input = (await req.json()) as SaleInput;
    if (!can(ctx.role, "viewCost")) input.date = undefined; // কর্মচারী শুধু আজকের তারিখে লেখে
    const r = await createSale({ shopId: ctx.shop.id, userId: ctx.user.id }, input);
    return { id: r.sale.id, invoiceNo: r.sale.invoiceNo, total: r.sale.total, due: r.sale.due, change: r.change, duplicate: r.duplicate };
  });
}

export const POST = (req: Request) => withLang(() => handlePOST(req));
