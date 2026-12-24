import { t, trMap } from "@/lib/i18n";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getOrder } from "@/server/orders";
import { isUuid } from "@/server/ledger";
import { methodLabel } from "@/lib/business-types";
import { dateText, qtyText, tk, toBn, todayDhaka } from "@/lib/format";
import { PageBody, PageHeader } from "@/components/page";
import { OrderButtons } from "./buttons";

const SO = trMap({ open: "খোলা", partial: "কিছু দেওয়া হয়েছে", done: "সম্পন্ন", cancelled: "বাতিল" });
const PO = trMap({ open: "খোলা", partial: "কিছু এসেছে", done: "সম্পন্ন", cancelled: "বাতিল" });

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCtx("sell");
  if (!isUuid(id)) notFound();
  const r = await getOrder(ctx.shop.id, id);
  if (!r) notFound();
  const o = r.order;
  if (o.kind === "purchase" && !can(ctx.role, "purchase")) notFound();
  const sale = o.kind === "sale";
  const pending = o.status === "open" || o.status === "partial";
  const late = pending && o.dueDate && o.dueDate < todayDhaka();
  // বিক্রি/কেনায় নিতে শুধু বাকি থাকা আর এখনো চালু প্রোডাক্ট
  const lines = r.items
    .filter((x) => x.product && x.product.active && x.item.qty - x.item.doneQty > 0)
    .map(({ item: i, product: p }) => ({
      productId: p!.id,
      name: p!.name,
      code: p!.code,
      unit: p!.unit,
      stock: p!.stock,
      isService: p!.isService,
      qty: Math.round((i.qty - i.doneQty) * 1000) / 1000,
      price: i.price,
      discount: i.qty ? Math.round((i.discount * (i.qty - i.doneQty)) / i.qty) : 0,
      retail: p!.salePrice,
      wholesale: p!.wholesalePrice,
      salePrice: p!.salePrice,
    }));

  return (
    <>
      <PageHeader
        title={sale ? t("সেলস অর্ডার #{0}", toBn(o.orderNo)) : t("পারচেজ অর্ডার #{0}", toBn(o.orderNo))}
        sub={`${dateText(o.date)}${r.by ? ` · ${r.by}` : ""}`}
        back={sale ? "/orders" : "/orders?type=purchase"}
      />
      <PageBody className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`badge ${o.status === "done" ? "bg-brand-50 text-brand-700" : o.status === "cancelled" ? "bg-slate-100" : late ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>
            {late ? t("দেরি হচ্ছে") : (sale ? SO : PO)[o.status]}
          </span>
          {o.dueDate && <span className="text-sm text-slate-500">{sale ? t("মাল দেওয়ার তারিখ: {0}", dateText(o.dueDate)) : t("মাল আসার তারিখ: {0}", dateText(o.dueDate))}</span>}
        </div>

        <div className="card p-4">
          <div className="mb-3 text-sm text-slate-600">
            {sale ? t("কাস্টমার:") : t("সাপ্লায়ার:")}{" "}
            {r.party ? <Link href={`/parties/${r.party.id}`} className="font-medium text-slate-900 hover:text-brand-700">{r.party.name}</Link> : <span className="font-medium text-slate-900">{o.customerName ?? "—"}</span>}
            {r.party?.phone && <> · {toBn(r.party.phone)}</>}
          </div>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th className="w-10">{t("ক্রম")}</th>
                  <th>{t("আইটেম")}</th>
                  <th className="text-right">{t("অর্ডার")}</th>
                  <th className="text-right">{sale ? t("দেওয়া হয়েছে") : t("এসেছে")}</th>
                  <th className="text-right">{t("বাকি")}</th>
                  <th className="text-right">{t("দাম")}</th>
                  <th className="text-right">{t("মোট দাম")}</th>
                </tr>
              </thead>
              <tbody>
                {r.items.map(({ item: i }, k) => {
                  const left = Math.max(0, Math.round((i.qty - i.doneQty) * 1000) / 1000);
                  return (
                    <tr key={i.id}>
                      <td className="text-slate-400">{toBn(k + 1)}</td>
                      <td>{i.name}</td>
                      <td className="text-right">{qtyText(i.qty)} {t(i.unit ?? "")}</td>
                      <td className="text-right">{qtyText(i.doneQty)}</td>
                      <td className={`text-right ${left > 0 && pending ? "font-semibold text-amber-700" : ""}`}>{qtyText(left)}</td>
                      <td className="text-right">{tk(i.price)}</td>
                      <td className="text-right font-medium">{tk(i.total)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div className="space-y-1 text-sm">
              {o.advance > 0 && (
                <>
                  <div className="flex justify-between"><span className="text-slate-600">{t("অগ্রিম")} ({methodLabel(o.advanceMethod ?? "cash")})</span><span>{tk(o.advance)}</span></div>
                  {o.advanceUsed > 0 && <div className="flex justify-between"><span className="text-slate-600">{sale ? t("বিক্রিতে কাটা") : t("কেনায় কাটা")}</span><span>{tk(o.advanceUsed)}</span></div>}
                  {o.advanceRefunded > 0 && <div className="flex justify-between"><span className="text-slate-600">{t("ফেরত")}</span><span>{tk(o.advanceRefunded)}</span></div>}
                  <div className="flex justify-between font-semibold"><span>{t("অগ্রিম বাকি")}</span><span>{tk(r.advanceLeft)}</span></div>
                </>
              )}
            </div>
            <div className="space-y-1 text-sm sm:ml-auto sm:w-64">
              <div className="flex justify-between"><span className="text-slate-600">{t("মোট")}</span><span>{tk(o.subtotal)}</span></div>
              {o.discount > 0 && <div className="flex justify-between"><span className="text-slate-600">{t("ছাড়")}</span><span>-{tk(o.discount)}</span></div>}
              {o.deliveryFee > 0 && <div className="flex justify-between"><span className="text-slate-600">{t("ডেলিভারি চার্জ")}</span><span>{tk(o.deliveryFee)}</span></div>}
              <div className="flex justify-between border-t border-slate-200 pt-1 text-lg font-bold"><span>{t("সর্বমোট")}</span><span>{tk(o.total)}</span></div>
            </div>
          </div>
          {o.note && <p className="mt-3 text-sm text-slate-600">{t("নোট:")} {o.note}</p>}
        </div>

        {r.links.length > 0 && (
          <div className="card p-4">
            <div className="mb-2 font-semibold">{sale ? t("এই অর্ডার থেকে বিক্রি") : t("এই অর্ডার থেকে কেনা")}</div>
            <ul className="space-y-1 text-sm">
              {r.links.map((l) => (
                <li key={l.id} className={l.voided ? "text-slate-400 line-through" : ""}>
                  <Link href={`/${sale ? "sales" : "purchases"}/${l.id}`} className="text-brand-700">#{toBn(l.no)}</Link> · {dateText(l.date)} · {tk(l.total)}
                </li>
              ))}
            </ul>
          </div>
        )}

        <OrderButtons
          id={o.id}
          kind={o.kind}
          orderNo={o.orderNo}
          open={pending}
          draftKey={sale ? `nx:sale-draft:${ctx.shop.id}:${ctx.user.id}` : `nx:purchase-draft:${ctx.shop.id}:${ctx.user.id}`}
          lines={lines}
          party={r.party ? { id: r.party.id, name: r.party.name, phone: r.party.phone, balance: r.party.balance, type: r.party.type } : null}
          customerName={o.customerName}
          advanceLeft={r.advanceLeft}
          advanceMethod={o.advanceMethod}
        />
      </PageBody>
    </>
  );
}
