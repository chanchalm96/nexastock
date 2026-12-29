import { t } from "@/lib/i18n";
import Link from "next/link";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { listParties } from "@/server/parties";
import { dateText, tk, toBn, todayDhaka } from "@/lib/format";
import { PageBody, PageHeader, Empty, Stat } from "@/components/page";
import { SearchBox } from "@/components/search-box";
import { ShareButtons } from "@/components/share-buttons";
import { dueShareText, linkToken, siteOrigin } from "@/server/share";

export default async function DuesPage({ searchParams }: { searchParams: Promise<{ q?: string; side?: string }> }) {
  const ctx = await requireCtx("collectDue");
  const sp = await searchParams;
  const seeSuppliers = can(ctx.role, "purchase");
  const side = sp.side === "payable" && seeSuppliers ? "payable" : sp.side === "receivable" || !seeSuppliers ? "receivable" : "any";
  const list = await listParties(ctx.shop.id, { q: sp.q, balance: side, type: seeSuppliers ? undefined : "customer", limit: 200 });
  const origin = await siteOrigin();
  const today = todayDhaka();
  const tab = (s: string, label: string) => (
    <Link href={`/dues?side=${s}`} className={`rounded-lg px-3 py-1.5 text-sm ${side === s ? "bg-brand-600 text-ink-900" : "border border-slate-300 bg-white"}`}>{label}</Link>
  );
  return (
    <>
      <PageHeader title={t("বাকির খাতা")} actions={<a href={`/dues/export?side=${side}`} className="btn-secondary">Excel</a>} />
      <PageBody className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Stat label={t("মোট পাওনা (কাস্টমারের কাছে)")} value={tk(list.receivable)} tone="warn" href="/dues?side=receivable" />
          {seeSuppliers && <Stat label={t("মোট দেনা (সাপ্লায়ারকে)")} value={tk(list.payable)} tone="bad" href="/dues?side=payable" />}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {seeSuppliers && <div className="flex gap-1">{tab("any", t("সব"))}{tab("receivable", t("পাওনা"))}{tab("payable", t("দেনা"))}</div>}
          <SearchBox placeholder={t("নাম বা ফোন")} />
        </div>
        {list.rows.length === 0 ? (
          <Empty>{sp.q ? t("কিছু পাওয়া যায়নি") : t("কোনো বাকি নেই। বাকিতে বিক্রি করলে কাস্টমারের নাম এখানে আসবে, এখান থেকেই আদায় আর WhatsApp-এ তাগাদা দেওয়া যাবে।")}</Empty>
        ) : (
          <div className="card overflow-x-auto">
            <table className="table">
              <thead><tr><th>{t("নাম")}</th><th className="hidden sm:table-cell">{t("ফোন")}</th><th className="text-right">{t("বাকি")}</th><th></th></tr></thead>
              <tbody>
                {list.rows.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link href={`/parties/${p.id}`} className="font-medium hover:text-brand-700">{p.name}</Link>
                      <div className="text-xs text-slate-500">
                        {p.type === "customer" ? t("কাস্টমার") : t("সাপ্লায়ার")}
                        {p.promiseDate && p.balance > 0 && (
                          <span className={`ml-1.5 rounded px-1.5 py-0.5 ${p.promiseDate <= today ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600"}`}>
                            {p.promiseDate < today ? t("{0} তারিখে দেওয়ার কথা ছিল", dateText(p.promiseDate)) : p.promiseDate === today ? t("আজ দেওয়ার কথা") : t("দেবেন {0}", dateText(p.promiseDate))}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="hidden sm:table-cell">{p.phone ? <a href={`tel:${p.phone}`} className="text-slate-600">{toBn(p.phone)}</a> : ""}</td>
                    <td className={`text-right font-semibold ${p.balance > 0 ? "text-amber-700" : "text-red-600"}`}>{p.balance > 0 ? t("পাওনা") : t("দেনা")} {tk(Math.abs(p.balance))}</td>
                    <td className="text-right">
                      <div className="flex flex-col items-end gap-1.5 sm:flex-row sm:justify-end">
                        {p.type === "customer" && p.balance > 0 && (
                          <ShareButtons compact phone={p.phone} label={t("তাগাদা")} text={dueShareText({ shop: ctx.shop, partyName: p.name, balance: p.balance, type: p.type, url: `${origin}/s/${linkToken("s", p.id)}` })} />
                        )}
                        <Link href={`/parties/${p.id}#pay`} className="btn-secondary px-3 py-1 text-sm">{p.balance > 0 ? t("আদায়") : t("টাকা দিন")}</Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PageBody>
    </>
  );
}
