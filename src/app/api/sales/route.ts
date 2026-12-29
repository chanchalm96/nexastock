import { withLang } from "@/lib/i18n-server";
import { can, canSeeCost } from "@/lib/permissions";
import { actionCtx } from "@/lib/auth";
import { createSale, getSale, type SaleInput } from "@/server/sales";
import { json } from "../_util";
import { todayDhaka } from "@/lib/format";

function offlineDateOk(input: SaleInput & { offlineAt?: unknown }) {
  if (typeof input.offlineAt !== "string" || typeof input.date !== "string") return false;
  const today = todayDhaka();
  const min = new Date(Date.parse(today) - 3 * 86400000).toISOString().slice(0, 10);
  return input.date >= min && input.date <= today;
}

// বিক্রি সেভ। একই client_key আবার এলে আগের বিক্রিই ফেরত দেয়, তাই নেট কেটে গেলে নিশ্চিন্তে আবার পাঠানো যায়।
async function handlePOST(req: Request) {
  return json(async () => {
    const ctx = await actionCtx("sell");
    const input = (await req.json()) as SaleInput;
    // কর্মচারী শুধু আজকের তারিখে লেখে। নেট ছাড়া ফোনে জমা থাকা বিক্রি পরে এলে বিক্রির দিনের তারিখ থাকে (৩ দিন পর্যন্ত)
    if (!can(ctx.role, "viewCost") && !offlineDateOk(input)) input.date = undefined;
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
