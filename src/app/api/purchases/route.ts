import { withLang } from "@/lib/i18n-server";
import { actionCtx } from "@/lib/auth";
import { createPurchase, findPurchaseByKey, type PurchaseInput } from "@/server/purchases";
import { json } from "../_util";

async function handlePOST(req: Request) {
  return json(async () => {
    const ctx = await actionCtx("purchase");
    const input = (await req.json()) as PurchaseInput;
    const p = await createPurchase({ shopId: ctx.shop.id, userId: ctx.user.id }, input);
    return { id: p.id, billNo: p.billNo, total: p.total, due: p.due };
  });
}

export const POST = (req: Request) => withLang(() => handlePOST(req));

// ফর্মের ড্রাফট আগেই সেভ হয়ে গেছে কিনা (একই clientKey), যাতে পুরোনো ড্রাফট আবার না খোলে
async function handleGET(req: Request) {
  return json(async () => {
    const ctx = await actionCtx("purchase", { write: false });
    const key = new URL(req.url).searchParams.get("clientKey") ?? "";
    const p = await findPurchaseByKey(ctx.shop.id, key);
    return p ? { id: p.id, billNo: p.billNo } : null;
  });
}

export const GET = (req: Request) => withLang(() => handleGET(req));
