import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCtx } from "@/lib/auth";
import { getPurchase } from "@/server/purchases";
import { isUuid } from "@/server/ledger";
import { methodLabel } from "@/lib/business-types";
import { dateText, qtyText, tk, toBn } from "@/lib/format";
import { PageBody, PageHeader } from "@/components/page";
import { can } from "@/lib/permissions";
import { VoidButton } from "@/components/void-button";
import { voidPurchaseAction } from "../actions";

export default async function PurchasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCtx("purchase");
  if (!isUuid(id)) notFound();
  const p = await getPurchase(ctx.shop.id, id);
  if (!p) notFound();
  return (
    <>
      <PageHeader title={`কেনা #${toBn(p.pur.billNo)}`} sub={`${dateText(p.pur.date)}${p.pur.supplierBillNo ? ` · মেমো ${p.pur.supplierBillNo}` : ""}`} back="/purchases"
        actions={
          !p.pur.voidedAt && can(ctx.role, "deleteRecords") ? (
            <VoidButton action={voidPurchaseAction.bind(null, p.pur.id)} label="কেনা বাতিল" confirmText="কেনাটা বাতিল করবেন? স্টক কমবে, দেওয়া টাকা ফেরত যোগ হবে আর সাপ্লায়ারের দেনা কমবে। এটা ফেরানো যাবে না।" />
          ) : undefined
        }
      />
      <PageBody className="max-w-3xl space-y-4">
        {p.pur.voidedAt && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">এই কেনা বাতিল করা হয়েছে। স্টক, টাকা আর সাপ্লায়ারের দেনা আগের অবস্থায় ফেরানো আছে।</p>}
        <div className="card p-4">
          <div className="text-sm text-slate-500">সাপ্লায়ার</div>
          <Link href={`/parties/${p.party.id}`} className="font-medium text-brand-700">{p.party.name}</Link>
        </div>
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>প্রোডাক্ট</th><th className="text-right">পরিমাণ</th><th className="text-right">কেনা দাম</th><th className="text-right">বিক্রি দাম</th><th className="text-right">মোট</th></tr></thead>
            <tbody>
              {p.items.map((i) => (
                <tr key={i.id}>
                  <td>{i.productId ? <Link href={`/products/${i.productId}`}>{i.name}</Link> : i.name}</td>
                  <td className="text-right">{qtyText(i.qty)}</td>
                  <td className="text-right">{tk(i.price)}</td>
                  <td className="text-right text-slate-500">{i.salePrice ? tk(i.salePrice) : "—"}</td>
                  <td className="text-right font-medium">{tk(i.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card ml-auto max-w-sm space-y-1 p-4 text-sm">
          <div className="flex justify-between"><span>মোট</span><span>{tk(p.pur.subtotal)}</span></div>
          {p.pur.discount > 0 && <div className="flex justify-between"><span>ছাড়</span><span>-{tk(p.pur.discount)}</span></div>}
          <div className="flex justify-between font-semibold"><span>সর্বমোট</span><span>{tk(p.pur.total)}</span></div>
          {p.payments.map((c) => <div key={c.id} className="flex justify-between"><span>দেওয়া ({methodLabel(c.method)})</span><span>{tk(c.amount)}</span></div>)}
          {p.pur.due > 0 && <div className="flex justify-between font-semibold text-red-600"><span>দেনা</span><span>{tk(p.pur.due)}</span></div>}
        </div>
        {p.pur.note && <p className="text-sm text-slate-600">নোট: {p.pur.note}</p>}
      </PageBody>
    </>
  );
}
