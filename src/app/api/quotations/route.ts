import { withLang } from "@/lib/i18n-server";
import { can } from "@/lib/permissions";
import { actionCtx } from "@/lib/auth";
import { createQuotation, type QuotationInput } from "@/server/quotations";
import { json } from "../_util";

// কোটেশন সেভ। একই client_key আবার এলে আগেরটাই ফেরত দেয়।
async function handlePOST(req: Request) {
  return json(async () => {
    const ctx = await actionCtx("sell");
    const input = (await req.json()) as QuotationInput;
    if (!can(ctx.role, "viewCost")) input.date = undefined;
    const r = await createQuotation({ shopId: ctx.shop.id, userId: ctx.user.id }, input);
    return { id: r.quotation.id, invoiceNo: r.quotation.quoteNo, total: r.quotation.total, due: 0, change: 0, duplicate: r.duplicate };
  });
}

export const POST = (req: Request) => withLang(() => handlePOST(req));
