import { withLang } from "@/lib/i18n-server";
import { can } from "@/lib/permissions";
import { recordPartyPayment } from "@/server/parties";
import { isUuid } from "@/server/ledger";
import { ActionError } from "@/server/errors";
import { t } from "@/lib/i18n";
import { db, schema } from "@/db";
import { and, eq } from "drizzle-orm";
import { appJson } from "@/server/app-api";

// কাস্টমারের বাকি আদায় (বা অনুমতি থাকলে সাপ্লায়ারকে শোধ)। একই client_key আবার এলে আগেরটা ফেরত।
async function handlePOST(req: Request) {
  const body = (await req.json()) as { clientKey: string; partyId: string; amount: number; discount?: number; method?: string; date?: string; note?: string };
  return appJson(
    async (ctx) => {
      if (!isUuid(body.clientKey)) throw new ActionError(t("ফর্মটা আবার খুলুন"));
      if (!isUuid(body.partyId)) throw new ActionError(t("পার্টি পাওয়া যায়নি"));
      const [p] = await db.select({ type: schema.parties.type }).from(schema.parties).where(and(eq(schema.parties.id, body.partyId), eq(schema.parties.shopId, ctx.shop.id)));
      if (p?.type === "supplier" && !can(ctx.role, "purchase")) throw new ActionError(t("এই কাজের অনুমতি আপনার নেই"));
      if (!can(ctx.role, "viewCost")) body.date = undefined;
      const pay = await recordPartyPayment({ shopId: ctx.shop.id, userId: ctx.user.id }, body);
      return { id: pay.id, receiptNo: pay.receiptNo, date: pay.date, amount: pay.amount };
    },
    "collectDue",
    { write: true },
  );
}

export const POST = (req: Request) => withLang(() => handlePOST(req));
