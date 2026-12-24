import { isLow } from "@/server/products";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { requireCtx } from "@/lib/auth";
import { can, canSeeCost } from "@/lib/permissions";
import { getCategories, getFields, listProducts, stockTotals } from "@/server/products";
import { qtyText, tk, toBn } from "@/lib/format";
import { PageBody, PageHeader, Empty } from "@/components/page";
import { SearchBox } from "@/components/search-box";
import { Pager } from "@/components/pager";

const SIZE = 50;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string; low?: string; page?: string }> }) {
  const ctx = await requireCtx("viewProducts");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const [fields, cats, list, totals] = await Promise.all([
    getFields(ctx.shop.id),
    getCategories(ctx.shop.id),
    listProducts(ctx.shop.id, { q: sp.q, categoryId: sp.cat, low: sp.low === "1", limit: SIZE, offset: (page - 1) * SIZE }),
    stockTotals(ctx.shop.id),
  ]);
  const cols = fields.filter((f) => f.showInList).slice(0, 3);
  const showCost = canSeeCost(ctx.role, ctx.shop.settings);
  const edit = can(ctx.role, "editProducts");

  return (
    <>
      <PageHeader
        title={t("প্রোডাক্ট ও স্টক")}
        sub={<>{t("মোট")} {toBn(totals.items)}{t("টা প্রোডাক্ট")}{showCost && <> {t("· স্টকের দাম")} {tk(totals.value)}</>}</>}
        actions={
          edit && (
            <>
              <Link href="/products/import" className="btn-secondary">{t("Excel ইমপোর্ট")}</Link>
              <a href="/products/export" className="btn-secondary">{t("Excel এক্সপোর্ট")}</a>
              <Link href="/products/new" className="btn-primary">{t("+ নতুন প্রোডাক্ট")}</Link>
            </>
          )
        }
      />
      <PageBody>
        <div className="mb-4 flex flex-col gap-2 sm:flex-row">
          <SearchBox placeholder={t("নাম, কোড{0} দিয়ে খুঁজুন", cols.length ? `, ${cols.map((c) => c.label).join(", ")}` : "")} autoFocus />
          <div className="flex gap-2">
            <form className="flex gap-2">
              {sp.q && <input type="hidden" name="q" value={sp.q} />}
              <select name="cat" defaultValue={sp.cat ?? ""} className="input w-auto">
                <option value="">{t("সব ক্যাটাগরি")}</option>
                {cats.map((c) => <option key={c.id} value={c.id}>{t(c.name)}</option>)}
              </select>
              <button className="btn-secondary">{t("দেখান")}</button>
            </form>
            <Link href={sp.low === "1" ? "/products" : "/products?low=1"} className={`btn-secondary whitespace-nowrap ${sp.low === "1" ? "border-amber-400 bg-amber-50" : ""}`}>
              {t("কম স্টক")} {totals.low ? `(${toBn(totals.low)})` : ""}
            </Link>
            {sp.low === "1" && totals.low > 0 && (
              <a href="/products/export?low=1" className="btn-secondary whitespace-nowrap">{t("কেনার তালিকা (Excel)")}</a>
            )}
          </div>
        </div>

        {list.rows.length === 0 ? (
          <Empty>
            {sp.q || sp.cat || sp.low ? t("কিছু পাওয়া যায়নি") : (
              <>{t("এখনো কোনো প্রোডাক্ট নেই।")} {edit && <><Link className="text-brand-700 underline" href="/products/new">{t("একটা যোগ করুন")}</Link> {t("অথবা")} <Link className="text-brand-700 underline" href="/products/import">{t("Excel থেকে ইমপোর্ট করুন")}</Link>।</>}</>
            )}
          </Empty>
        ) : (
          <>
            {/* বড় স্ক্রিনে টেবিল */}
            <div className="card hidden overflow-x-auto md:block">
              <table className="table">
                <thead>
                  <tr>
                    <th>{t("নাম")}</th>
                    {cols.map((c) => <th key={c.id}>{t(c.label)}</th>)}
                    <th>{t("ক্যাটাগরি")}</th>
                    {showCost && <th className="text-right">{t("কেনা দাম")}</th>}
                    <th className="text-right">{t("বিক্রি দাম")}</th>
                    <th className="text-right">{t("স্টক")}</th>
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((p) => {
                    const low = isLow(p, ctx.shop.settings.defaultLowStock);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td>
                          <Link href={`/products/${p.id}`} className="font-medium text-slate-900 hover:text-brand-700">{p.name}</Link>
                          {p.code && <div className="text-xs text-slate-500">{p.code}</div>}
                        </td>
                        {cols.map((c) => <td key={c.id} className="text-slate-600">{p.attributes[c.key] ?? ""}</td>)}
                        <td className="text-slate-600">{p.category ? t(p.category) : ""}</td>
                        {showCost && <td className="text-right">{tk(p.avgCost || p.purchasePrice)}</td>}
                        <td className="text-right font-medium">{tk(p.salePrice)}</td>
                        <td className="text-right">
                          {p.isService ? <span className="text-slate-400">{t("সার্ভিস")}</span> : (
                            <span className={low ? "badge bg-red-50 text-red-700" : p.stock <= 0 ? "text-red-600" : ""}>{qtyText(p.stock)} {t(p.unit ?? "")}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {/* মোবাইলে কার্ড */}
            <div className="space-y-2 md:hidden">
              {list.rows.map((p) => {
                const low = isLow(p, ctx.shop.settings.defaultLowStock);
                return (
                  <Link key={p.id} href={`/products/${p.id}`} className="card block p-3">
                    <div className="flex justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium">{p.name}</div>
                        <div className="truncate text-xs text-slate-500">
                          {[p.code, ...cols.map((c) => p.attributes[c.key])].filter(Boolean).join(" · ")}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">{tk(p.salePrice)}</div>
                        {!p.isService && <div className={`text-xs ${low || p.stock <= 0 ? "text-red-600" : "text-slate-500"}`}>{t("স্টক")} {qtyText(p.stock)} {t(p.unit ?? "")}</div>}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
            <Pager page={page} total={list.count} size={SIZE} params={{ q: sp.q, cat: sp.cat, low: sp.low }} />
          </>
        )}
      </PageBody>
    </>
  );
}
