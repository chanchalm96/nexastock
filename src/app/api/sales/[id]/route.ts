import { withLang } from "@/lib/i18n-server";
import { can, canSeeCost } from "@/lib/permissions";
import { actionCtx } from "@/lib/auth";
import { editSale, getSale, type SaleInput } from "@/server/sales";
import { isUuid } from "@/server/ledger";
import { ActionError } from "@/server/errors";
import { t } from "@/lib/i18n";
import { json } from "../../_util";

// বিক্রি এডিট (মালিক): আগের লাইন উল্টো এন্ট্রি দিয়ে ফেরত, নতুন লাইন বসে; উত্তর নতুন বিক্রির মতোই
async function handlePUT(req: Request, id: string) {
  return json(async () => {
    const ctx = await actionCtx("deleteRecords");
    if (!isUuid(id)) throw new ActionError(t("বিক্রি পাওয়া যায়নি"));
    const input = (await req.json()) as SaleInput;
    if (!can(ctx.role, "viewCost")) input.date = undefined;
    const r = await editSale({ shopId: ctx.shop.id, userId: ctx.user.id }, id, input);
    const full = await getSale(ctx.shop.id, id);
    const showCost = canSeeCost(ctx.role, ctx.shop.settings);
    return {
      id: r.sale.id,
      invoiceNo: r.sale.invoiceNo,
      total: r.sale.total,
      due: r.sale.due,
      change: r.change,
      subtotal: r.sale.subtotal,
      discount: r.sale.discount,
      deliveryFee: r.sale.deliveryFee,
      items: (full?.items ?? []).map((i) => ({
        name: i.name,
        unit: i.unit,
        qty: i.qty,
        price: i.price,
        discount: i.discount,
        total: i.total,
        profit: showCost ? i.total - Math.round(i.qty * i.unitCost) : null,
      })),
    };
  });
}

export const PUT = async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return withLang(() => handlePUT(req, id));
};
