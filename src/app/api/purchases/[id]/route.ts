import { withLang } from "@/lib/i18n-server";
import { actionCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { canEditPurchase, editPurchase, getPurchase, type PurchaseEditInput } from "@/server/purchases";
import { isUuid } from "@/server/ledger";
import { ActionError } from "@/server/errors";
import { t } from "@/lib/i18n";
import { json } from "../../_util";

// একটা কেনা (ওয়েবের এডিট পাতা আর Android অ্যাপ দুটোই ব্যবহার করতে পারে)
async function handleGET(id: string) {
  return json(async () => {
    const ctx = await actionCtx("purchase", { write: false });
    if (!isUuid(id)) throw new ActionError(t("কেনা পাওয়া যায়নি"));
    const p = await getPurchase(ctx.shop.id, id);
    if (!p) throw new ActionError(t("কেনা পাওয়া যায়নি"));
    return {
      ...p.pur,
      party: { id: p.party.id, name: p.party.name, phone: p.party.phone, balance: p.party.balance },
      items: p.items.map((i) => ({ productId: i.productId, name: i.name, qty: i.qty, price: i.price, salePrice: i.salePrice, total: i.total })),
      payments: p.payments.map((c) => ({ method: c.method, amount: c.amount })),
      canEdit: can(ctx.role, "deleteRecords") && canEditPurchase(p.pur),
    };
  });
}

// কেনা এডিট (মালিক): body নতুন কেনার মতোই (clientKey আর purchaseOrderId লাগে না)
async function handlePUT(req: Request, id: string) {
  return json(async () => {
    const ctx = await actionCtx("deleteRecords");
    if (!isUuid(id)) throw new ActionError(t("কেনা পাওয়া যায়নি"));
    const input = (await req.json()) as PurchaseEditInput;
    const p = await editPurchase({ shopId: ctx.shop.id, userId: ctx.user.id }, id, input);
    return { id: p.id, billNo: p.billNo, total: p.total, due: p.due };
  });
}

export const GET = async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return withLang(() => handleGET(id));
};
export const PUT = async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return withLang(() => handlePUT(req, id));
};
