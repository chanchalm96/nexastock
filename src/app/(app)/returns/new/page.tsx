import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { getSale, getSaleByInvoice } from "@/server/sales";
import { isUuid } from "@/server/ledger";
import { normalizeDigits, toBn } from "@/lib/format";
import { PageBody, PageHeader } from "@/components/page";
import { ReturnForm, type SaleForReturn } from "./return-form";

export default async function NewReturnPage({ searchParams }: { searchParams: Promise<{ sale?: string; invoice?: string }> }) {
  const ctx = await requireCtx("sell");
  const sp = await searchParams;
  let s = null;
  let notFound = false;
  if (sp.sale && isUuid(sp.sale)) s = await getSale(ctx.shop.id, sp.sale);
  else if (sp.invoice) {
    const n = Number(normalizeDigits(sp.invoice).replace(/\D/g, ""));
    if (n) s = await getSaleByInvoice(ctx.shop.id, n);
    notFound = !s;
  }
  const sale: SaleForReturn | null =
    s && !s.sale.voidedAt
      ? {
          id: s.sale.id,
          invoiceNo: s.sale.invoiceNo,
          party: s.party ? { id: s.party.id, name: s.party.name, phone: s.party.phone, balance: s.party.balance, type: s.party.type } : null,
          items: s.items
            .filter((i) => i.productId && i.qty > i.returnedQty)
            .map((i) => ({ saleItemId: i.id, productId: i.productId!, name: i.name, unit: i.unit, left: i.qty - i.returnedQty, price: Math.round((i.total * billFactor(s!.sale)) / i.qty) })),
        }
      : null;

  return (
    <>
      <PageHeader title={sale ? t("মাল ফেরত: ইনভয়েস #{0}", toBn(sale.invoiceNo)) : t("মাল ফেরত")} back="/returns" />
      <PageBody className="space-y-4">
        {!sale && (
          <form className="card flex max-w-xl flex-wrap items-end gap-2 p-4">
            <div className="flex-1">
              <label className="label">{t("ইনভয়েস নম্বর জানা থাকলে")}</label>
              <input name="invoice" className="input" inputMode="numeric" defaultValue={sp.invoice} placeholder={t("যেমন ১২৫")} />
            </div>
            <button className="btn-secondary">{t("খুঁজুন")}</button>
            {notFound && <p className="w-full text-sm text-red-600">{t("এই নম্বরের ইনভয়েস পাওয়া যায়নি। নিচে সরাসরি প্রোডাক্ট বেছে ফেরত নিতে পারেন।")}</p>}
          </form>
        )}
        <ReturnForm key={sale?.id ?? "manual"} sale={sale} />
      </PageBody>
    </>
  );
}

// বিলে ছাড় থাকলে ফেরতের দামও সেই অনুপাতে (সার্ভারও একই হিসাব করে)
function billFactor(sale: { subtotal: number; discount: number }) {
  return sale.subtotal > 0 ? Math.min(1, Math.max(0, (sale.subtotal - sale.discount) / sale.subtotal)) : 1;
}
