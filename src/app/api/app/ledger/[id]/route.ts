import { withLang } from "@/lib/i18n-server";
import { can } from "@/lib/permissions";
import { getParty, partyStatement } from "@/server/parties";
import { isUuid } from "@/server/ledger";
import { ActionError } from "@/server/errors";
import { t } from "@/lib/i18n";
import { appJson } from "@/server/app-api";

// একজন পার্টির খাতা, চলমান ব্যালান্সসহ (শেষের ২০০টা)
export const GET = async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return withLang(() =>
    appJson(async (ctx) => {
      if (!isUuid(id)) throw new ActionError(t("পার্টি পাওয়া যায়নি"));
      const p = await getParty(ctx.shop.id, id);
      if (!p || (p.type === "supplier" && !can(ctx.role, "purchase"))) throw new ActionError(t("পার্টি পাওয়া যায়নি"));
      const rows = await partyStatement(ctx.shop.id, id);
      return {
        party: { id: p.id, name: p.name, phone: p.phone, type: p.type, balance: p.balance },
        items: rows.slice(-200).reverse().map((r) => ({ id: r.id, date: r.date, kind: r.kind, amount: r.amount, balance: r.balance, note: r.note, refId: r.refId })),
      };
    }),
  );
};
