import { t } from "@/lib/i18n";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCtx } from "@/lib/auth";
import { canEditPurchase, getPurchase } from "@/server/purchases";
import { isUuid } from "@/server/ledger";
import { methodLabel } from "@/lib/business-types";
import { dateText, qtyText, timeText, tk, toBn } from "@/lib/format";
import { PageBody, PageHeader } from "@/components/page";
import { can } from "@/lib/permissions";
import { VoidButton } from "@/components/void-button";
import { voidPurchaseAction } from "../actions";

// কেনার বিস্তারিত (বিক্রির পাতার মতো): সেভ বা এডিটের পর সরাসরি এখানে আসে
export default async function PurchasePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; late?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const ctx = await requireCtx("purchase");
  if (!isUuid(id)) notFound();
  const p = await getPurchase(ctx.shop.id, id);
  if (!p) notFound();
  const pur = p.pur;
  const owner = can(ctx.role, "deleteRecords");
  const totalQty = p.items.reduce((a, i) => a + i.qty, 0);
  const sub = [dateText(pur.date), timeText(pur.createdAt), p.by, pur.supplierBillNo ? t("মেমো {0}", pur.supplierBillNo) : null].filter(Boolean).join(" · ");

  return (
    <>
      <PageHeader
        title={t("কেনা #{0}", toBn(pur.billNo))}
        sub={sub}
        back="/purchases"
        actions={
          <>
            <a href={`/purchases/${pur.id}/print`} target="_blank" className="btn-secondary">{t("🖨 প্রিন্ট")}</a>
            {!pur.voidedAt && owner && canEditPurchase(pur) && <Link href={`/purchases/${pur.id}/edit`} className="btn-secondary">{t("এডিট")}</Link>}
            {!pur.voidedAt && owner && (
              <VoidButton action={voidPurchaseAction.bind(null, pur.id)} label={t("কেনা বাতিল")} confirmText={t("কেনাটা বাতিল করবেন? স্টক কমবে, দেওয়া টাকা ফেরত যোগ হবে আর সাপ্লায়ারের দেনা কমবে। এটা ফেরানো যাবে না।")} />
            )}
          </>
        }
      />
      <PageBody className="max-w-3xl space-y-4">
        {sp.saved && !pur.voidedAt && (
          // নতুন কেনা বা এডিট সেভ হয়ে এলে: খবর আর পরের কেনা শুরুর বোতাম
          <div className="no-print flex flex-wrap items-center gap-3 rounded-2xl bg-brand-50 p-4">
            <span className="text-2xl text-brand-700">✓</span>
            <div className="min-w-[12rem] flex-1">
              <div className="font-semibold text-brand-700">{sp.saved === "edit" ? t("কেনা #{0} এডিট হয়েছে", toBn(pur.billNo)) : t("কেনা #{0} সেভ হয়েছে", toBn(pur.billNo))}</div>
              <div className="text-sm text-slate-600">{t("স্টক বেড়েছে আর কেনা দাম আপডেট হয়েছে।")}</div>
            </div>
            <Link href="/purchases/new" className="btn-primary" autoFocus>{t("+ নতুন কেনা")}</Link>
            {sp.late && (
              <p className="w-full rounded-lg bg-red-50 p-3 text-sm text-red-700">{t("এই ফর্মটা আগেই সেভ হয়ে গিয়েছিল, তাই পরে করা বদলগুলো এতে নেই। দরকার হলে এডিট করুন বা বাকিটা নতুন কেনা হিসেবে লিখুন।")}</p>
            )}
          </div>
        )}
        {pur.voidedAt && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{t("এই কেনা বাতিল করা হয়েছে। স্টক, টাকা আর সাপ্লায়ারের দেনা আগের অবস্থায় ফেরানো আছে।")}</p>}
        <div className="card flex flex-wrap items-center justify-between gap-2 p-4">
          <div className="min-w-0">
            <div className="text-sm text-slate-500">{t("সাপ্লায়ার")}</div>
            <Link href={`/parties/${p.party.id}`} className="font-medium text-brand-700">{p.party.name}</Link>
            {p.party.phone && <div className="text-sm text-slate-500">{toBn(p.party.phone)}</div>}
          </div>
          <div className="text-right text-sm">
            <div className="text-slate-500">{t("এখনকার হিসাব")}</div>
            <div className={`money font-semibold ${p.party.balance < 0 ? "text-red-600" : p.party.balance > 0 ? "text-brand-700" : ""}`}>{p.party.balance === 0 ? t("কোনো বাকি নেই") : p.party.balance > 0 ? t("পাওনা {0}", tk(p.party.balance)) : t("দেনা {0}", tk(-p.party.balance))}</div>
          </div>
        </div>
        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th className="hidden w-8 sm:table-cell">#</th>
                <th>{t("প্রোডাক্ট")}</th>
                <th className="text-right">{t("পরিমাণ")}</th>
                <th className="text-right">{t("কেনা দাম")}</th>
                <th className="hidden text-right sm:table-cell">{t("বিক্রি দাম")}</th>
                <th className="text-right">{t("মোট")}</th>
              </tr>
            </thead>
            <tbody>
              {p.items.map((i, k) => (
                <tr key={i.id}>
                  <td className="hidden text-slate-400 sm:table-cell">{toBn(k + 1)}</td>
                  <td>{i.productId ? <Link href={`/products/${i.productId}`} className="hover:text-brand-700">{i.name}</Link> : i.name}</td>
                  <td className="text-right">{qtyText(i.qty)}</td>
                  <td className="text-right">{tk(i.price)}</td>
                  <td className="hidden text-right text-slate-500 sm:table-cell">{i.salePrice ? tk(i.salePrice) : "—"}</td>
                  <td className="text-right font-medium">{tk(i.total)}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className="hidden sm:table-cell" />
                <td>{t("মোট")}</td>
                <td className="text-right">{qtyText(totalQty)}</td>
                <td />
                <td className="hidden sm:table-cell" />
                <td className="text-right">{tk(pur.subtotal)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="card ml-auto max-w-sm space-y-1 p-4 text-sm">
          <Row l={t("মোট")}>{tk(pur.subtotal)}</Row>
          {pur.discount > 0 && <Row l={t("ছাড়")}>-{tk(pur.discount)}</Row>}
          <div className="flex justify-between border-t border-slate-200 pt-1 text-base font-semibold"><span>{t("সর্বমোট")}</span><span>{tk(pur.total)}</span></div>
          {p.payments.map((c) => <Row key={c.id} l={t("দেওয়া ({0})", methodLabel(c.method))}>{tk(c.amount)}</Row>)}
          {pur.advanceUsed > 0 && <Row l={t("অর্ডারের অগ্রিম থেকে")}>{tk(pur.advanceUsed)}</Row>}
          {pur.purchaseOrderId && <Row l={t("অর্ডার")}><Link href={`/orders/${pur.purchaseOrderId}`} className="text-brand-700 underline">{t("দেখুন")}</Link></Row>}
          {pur.due > 0 ? <Row l={t("দেনা")}><span className="font-semibold text-red-600">{tk(pur.due)}</span></Row> : <Row l={t("দেনা")}>{t("নেই")}</Row>}
        </div>
        {pur.note && <p className="text-sm text-slate-600">{t("নোট:")} {pur.note}</p>}
      </PageBody>
    </>
  );
}

function Row({ l, children }: { l: string; children: React.ReactNode }) {
  return <div className="flex justify-between"><span className="text-slate-600">{l}</span><span>{children}</span></div>;
}
