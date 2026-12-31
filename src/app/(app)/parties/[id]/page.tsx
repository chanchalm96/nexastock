import { t, trMap } from "@/lib/i18n";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getParty, partyCategorySuggestions, partyStatement } from "@/server/parties";
import { listSales } from "@/server/sales";
import { isUuid } from "@/server/ledger";
import { dateText, tk, toBn } from "@/lib/format";
import { PageBody, PageHeader, Stat } from "@/components/page";
import { PartyForm } from "../party-form";
import { PaymentForm } from "./payment-form";
import { PromiseForm } from "./promise-form";
import { ShareButtons } from "@/components/share-buttons";
import { dueShareText, shareUrl } from "@/server/share";

const KIND: Record<string, string> = trMap({
  opening: "আগের বাকি",
  sale: "বিক্রি",
  sale_return: "মাল ফেরত",
  collection: "বাকি আদায়",
  purchase: "কেনা",
  purchase_return: "কেনা ফেরত",
  supplier_payment: "টাকা দেওয়া",
  order_advance: "অর্ডারের অগ্রিম",
  advance_used: "অগ্রিম কাটা",
  adjust: "সমন্বয়",
});

export default async function PartyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCtx("editParties");
  if (!isUuid(id)) notFound();
  const p = await getParty(ctx.shop.id, id);
  if (!p) notFound();
  if (p.type === "supplier" && !can(ctx.role, "purchase")) notFound();
  const [st, sales, categories] = await Promise.all([
    partyStatement(ctx.shop.id, id),
    p.type === "customer" ? listSales(ctx.shop.id, { partyId: id, limit: 10 }) : null,
    partyCategorySuggestions(ctx.shop.id, ctx.shop.businessType),
  ]);
  const isCust = p.type === "customer";
  const stUrl = await shareUrl("s", p.id);
  const shareText = dueShareText({ shop: ctx.shop, partyName: p.name, balance: p.balance, type: p.type, url: stUrl });

  return (
    <>
      <PageHeader title={p.name} sub={[isCust ? t("কাস্টমার") : t("সাপ্লায়ার"), p.category, p.phone ? toBn(p.phone) : null, p.email].filter(Boolean).join(" · ")} back={isCust ? "/parties?type=customer" : "/parties?type=supplier"}
        actions={
          <>
            <a href={`/parties/${p.id}/statement`} target="_blank" className="btn-secondary">{t("স্টেটমেন্ট / PDF")}</a>
            <ShareButtons phone={p.phone} text={shareText} url={stUrl} title={p.name} label={isCust && p.balance > 0 ? t("WhatsApp-এ তাগাদা") : t("WhatsApp-এ হিসাব")} />
          </>
        }
      />
      <PageBody className="space-y-6">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <Stat
            label={p.balance >= 0 ? t("আমাদের পাওনা") : t("আমাদের দেনা")}
            value={tk(Math.abs(p.balance))}
            tone={p.balance > 0 ? "warn" : p.balance < 0 ? "bad" : "default"}
          />
          {sales && <Stat label={t("মোট বিক্রি")} value={tk(sales.total)} />}
        </div>
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            <div className="card overflow-x-auto">
              <div className="border-b border-slate-200 p-3 font-semibold">{t("খাতা (লেজার)")}</div>
              {st.length === 0 ? (
                <p className="p-3 text-sm text-slate-500">{t("এখনো কোনো বাকির লেনদেন নেই।")}</p>
              ) : (
                <table className="table">
                  <thead><tr><th>{t("তারিখ")}</th><th>{t("বিবরণ")}</th><th className="text-right">{isCust ? t("বাকি বাড়ল") : t("দেনা কমল")}</th><th className="text-right">{isCust ? t("জমা/কমল") : t("দেনা বাড়ল")}</th><th className="text-right">{t("ব্যালান্স")}</th></tr></thead>
                  <tbody>
                    {[...st].reverse().map((e) => (
                      <tr key={e.id}>
                        <td className="whitespace-nowrap">{dateText(e.date)}</td>
                        <td>{KIND[e.kind] ?? e.kind}{e.note ? <span className="text-xs text-slate-500"> · {e.note}</span> : ""}</td>
                        <td className="text-right">{e.amount > 0 ? tk(e.amount) : ""}</td>
                        <td className="text-right">{e.amount < 0 ? tk(-e.amount) : ""}</td>
                        <td className="text-right font-medium">{e.balance >= 0 ? tk(e.balance) : t("দেনা {0}", tk(-e.balance))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            {sales && sales.rows.length > 0 && (
              <div className="card overflow-x-auto">
                <div className="border-b border-slate-200 p-3 font-semibold">{t("শেষ বিক্রিগুলো")}</div>
                <table className="table">
                  <tbody>
                    {sales.rows.map(({ sale: s }) => (
                      <tr key={s.id}>
                        <td><Link href={`/sales/${s.id}`} className="text-brand-700">#{toBn(s.invoiceNo)}</Link></td>
                        <td>{dateText(s.date)}</td>
                        <td className="text-right">{tk(s.total)}</td>
                        <td className="text-right">{s.due > 0 ? <span className="text-amber-700">{t("বাকি")} {tk(s.due)}</span> : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <div className="space-y-6">
            <PaymentForm partyId={p.id} type={p.type} balance={p.balance} canBackdate={can(ctx.role, "viewCost")} />
            {isCust && (p.balance > 0 || p.promiseDate) && <PromiseForm partyId={p.id} current={p.promiseDate} />}
            <PartyForm initial={{ id: p.id, type: p.type, name: p.name, phone: p.phone, address: p.address, email: p.email, category: p.category }} allowSupplier categories={categories} />
          </div>
        </div>
      </PageBody>
    </>
  );
}
