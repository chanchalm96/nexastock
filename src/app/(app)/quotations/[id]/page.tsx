import { t, trMap } from "@/lib/i18n";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCtx } from "@/lib/auth";
import { getQuotation } from "@/server/quotations";
import { isUuid } from "@/server/ledger";
import { dateText, qtyText, tk, toBn, todayDhaka } from "@/lib/format";
import { PageBody, PageHeader } from "@/components/page";
import { QuoteButtons } from "./buttons";

const STATUS = trMap({ open: "খোলা", converted: "বিক্রি হয়েছে", cancelled: "বাতিল" });

export default async function QuotationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCtx("sell");
  if (!isUuid(id)) notFound();
  const r = await getQuotation(ctx.shop.id, id);
  if (!r) notFound();
  const q = r.quotation;
  const expired = q.status === "open" && q.validUntil && q.validUntil < todayDhaka();
  // বিক্রিতে নিতে শুধু এখনো চালু প্রোডাক্টগুলো (দাম কোটেশনের, স্টক আজকের)
  const lines = r.items
    .filter((i) => i.product && i.product.active)
    .map(({ item: i, product: p }) => ({
      productId: p!.id,
      name: p!.name,
      code: p!.code,
      unit: p!.unit,
      stock: p!.stock,
      isService: p!.isService,
      qty: i.qty,
      price: i.price,
      discount: i.discount,
      retail: p!.salePrice,
      wholesale: p!.wholesalePrice,
    }));
  const missing = r.items.length - lines.length;

  return (
    <>
      <PageHeader title={t("কোটেশন #{0}", toBn(q.quoteNo))} sub={`${dateText(q.date)}${r.by ? ` · ${r.by}` : ""}`} back="/quotations" />
      <PageBody className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`badge ${q.status === "converted" ? "bg-brand-50 text-brand-700" : q.status === "cancelled" ? "bg-slate-100" : expired ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>
            {expired ? t("মেয়াদ শেষ") : STATUS[q.status]}
          </span>
          {q.validUntil && <span className="text-sm text-slate-500">{t("মেয়াদ: {0} পর্যন্ত", dateText(q.validUntil))}</span>}
          {q.status === "converted" && q.saleId && (
            <Link href={`/sales/${q.saleId}`} className="text-sm font-medium text-brand-700 underline">{t("বিক্রি #{0} দেখুন", toBn(r.saleNo ?? 0))}</Link>
          )}
        </div>

        <div className="card p-4">
          <div className="mb-3 text-sm text-slate-600">
            {t("কাস্টমার:")} <span className="font-medium text-slate-900">{r.party?.name ?? q.customerName ?? "—"}</span>
            {r.party?.phone && <> · {toBn(r.party.phone)}</>}
          </div>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th className="w-10">{t("ক্রম")}</th>
                  <th>{t("আইটেম")}</th>
                  <th className="text-right">{t("পরিমাণ")}</th>
                  <th className="text-right">{t("দাম")}</th>
                  <th className="text-right">{t("ছাড়")}</th>
                  <th className="text-right">{t("মোট দাম")}</th>
                </tr>
              </thead>
              <tbody>
                {r.items.map(({ item: i }, k) => (
                  <tr key={i.id}>
                    <td className="text-slate-400">{toBn(k + 1)}</td>
                    <td>{i.name}</td>
                    <td className="text-right">{qtyText(i.qty)} {t(i.unit ?? "")}</td>
                    <td className="text-right">{tk(i.price)}</td>
                    <td className="text-right">{i.discount ? tk(i.discount) : ""}</td>
                    <td className="text-right font-medium">{tk(i.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 ml-auto max-w-xs space-y-1 text-sm">
            <div className="flex justify-between"><span className="text-slate-600">{t("মোট")}</span><span>{tk(q.subtotal)}</span></div>
            {q.discount > 0 && <div className="flex justify-between"><span className="text-slate-600">{t("ছাড়")}</span><span>-{tk(q.discount)}</span></div>}
            {q.deliveryFee > 0 && <div className="flex justify-between"><span className="text-slate-600">{t("ডেলিভারি চার্জ")}</span><span>{tk(q.deliveryFee)}</span></div>}
            <div className="flex justify-between border-t border-slate-200 pt-1 text-lg font-bold"><span>{t("সর্বমোট")}</span><span>{tk(q.total)}</span></div>
          </div>
          {q.note && <p className="mt-3 text-sm text-slate-600">{t("নোট:")} {q.note}</p>}
        </div>

        {q.status === "open" && missing > 0 && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{t("{0}টা প্রোডাক্ট এখন তালিকায় নেই, বিক্রিতে নিলে সেগুলো বাদ যাবে।", toBn(missing))}</p>
        )}
        <QuoteButtons
          id={q.id}
          quoteNo={q.quoteNo}
          open={q.status === "open" && lines.length > 0}
          saleKey={`nx:sale-draft:${ctx.shop.id}:${ctx.user.id}`}
          lines={lines}
          party={r.party ? { id: r.party.id, name: r.party.name, phone: r.party.phone, balance: r.party.balance, type: r.party.type } : null}
          customerName={q.customerName}
          discount={q.discount}
          delivery={q.deliveryFee}
          note={q.note}
        />
      </PageBody>
    </>
  );
}
