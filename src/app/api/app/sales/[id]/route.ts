import { withLang } from "@/lib/i18n-server";
import { canSeeCost } from "@/lib/permissions";
import { getSale } from "@/server/sales";
import { isUuid } from "@/server/ledger";
import { ActionError } from "@/server/errors";
import { t } from "@/lib/i18n";
import { appJson } from "@/server/app-api";

// একটা বিক্রির বিস্তারিত
export const GET = async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return withLang(() =>
    appJson(async (ctx) => {
      if (!isUuid(id)) throw new ActionError(t("বিক্রি পাওয়া যায়নি"));
      const s = await getSale(ctx.shop.id, id);
      if (!s) throw new ActionError(t("বিক্রি পাওয়া যায়নি"));
      const showCost = canSeeCost(ctx.role, ctx.shop.settings);
      return {
        id: s.sale.id,
        invoiceNo: s.sale.invoiceNo,
        date: s.sale.date,
        createdAt: s.sale.createdAt,
        party: s.party ? { id: s.party.id, name: s.party.name, phone: s.party.phone } : null,
        customerName: s.sale.customerName,
        seller: s.seller,
        subtotal: s.sale.subtotal,
        discount: s.sale.discount,
        deliveryFee: s.sale.deliveryFee,
        total: s.sale.total,
        paid: s.sale.paid,
        due: s.sale.due,
        returnedTotal: s.sale.returnedTotal,
        note: s.sale.note,
        voided: !!s.sale.voidedAt,
        profit: showCost ? s.sale.total - s.sale.deliveryFee - s.sale.costTotal : null,
        items: s.items.map((i) => ({
          productId: i.productId,
          name: i.name,
          unit: i.unit,
          qty: i.qty,
          price: i.price,
          discount: i.discount,
          total: i.total,
          profit: showCost ? i.total - Math.round(i.qty * i.unitCost) : null,
        })),
        payments: s.payments.map((p) => ({ method: p.method, amount: p.amount })),
      };
    }),
  );
};
