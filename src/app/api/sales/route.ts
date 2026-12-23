import { withLang } from "@/lib/i18n-server";
import { can, canSeeCost } from "@/lib/permissions";
import { actionCtx } from "@/lib/auth";
import { createSale, getSale, type SaleInput } from "@/server/sales";
import { json } from "../_util";

// বিক্রি সেভ। একই client_key আবার এলে আগের বিক্রিই ফেরত দেয়, তাই নেট কেটে গেলে নিশ্চিন্তে আবার পাঠানো যায়।
async function handlePOST(req: Request) {
  return json(async () => {
    const ctx = await actionCtx("sell");
    const input = (await req.json()) as SaleInput;
    if (!can(ctx.role, "viewCost")) input.date = undefined; // কর্মচারী শুধু আজকের তারিখে লেখে
    const r = await createSale({ shopId: ctx.shop.id, userId: ctx.user.id }, input);
    // সেভ হওয়ার পর পাতায় তালিকা দেখাতে সেভ হওয়া লাইনগুলোই ফেরত (লাভ শুধু যারা কেনা দাম দেখে)
    const full = await getSale(ctx.shop.id, r.sale.id);
    const showCost = canSeeCost(ctx.role, ctx.shop.settings);
    const items = (full?.items ?? []).map((i) => ({
      name: i.name,
      unit: i.unit,
      qty: i.qty,
      price: i.price,
      discount: i.discount,
      total: i.total,
      profit: showCost ? i.total - Math.round(i.qty * i.unitCost) : null,
    }));
    return {
      id: r.sale.id,
      invoiceNo: r.sale.invoiceNo,
      total: r.sale.total,
      due: r.sale.due,
      change: r.change,
      duplicate: r.duplicate,
      subtotal: r.sale.subtotal,
      discount: r.sale.discount,
      deliveryFee: r.sale.deliveryFee,
      items,
    };
  });
}

export const POST = (req: Request) => withLang(() => handlePOST(req));
