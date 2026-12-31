import { t } from "@/lib/i18n";
import Link from "next/link";
import { requireCtx } from "@/lib/auth";
import { can, canSeeCost } from "@/lib/permissions";
import { getCategories, getFields, listProducts, parseStockSort, stockTotals } from "@/server/products";
import { tk, toBn } from "@/lib/format";
import { PageBody, PageHeader, Empty } from "@/components/page";
import { SearchBox } from "@/components/search-box";
import { Pager } from "@/components/pager";
import { ProductList } from "./product-list";
import { toListRow } from "./list-row";

const SIZES = [100, 200, 500];

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string; low?: string; page?: string; sort?: string; size?: string; off?: string }> }) {
  const ctx = await requireCtx("viewProducts");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const sort = parseStockSort(sp.sort);
  const off = sp.off === "1";
  const SIZE = SIZES.includes(Number(sp.size)) ? Number(sp.size) : SIZES[0];
  const sizeParam = SIZE !== SIZES[0] ? String(SIZE) : undefined;
  const [fields, cats, list, totals] = await Promise.all([
    getFields(ctx.shop.id),
    getCategories(ctx.shop.id),
    listProducts(ctx.shop.id, { q: sp.q, categoryId: sp.cat, low: sp.low === "1", onlyInactive: off, sort, limit: SIZE, offset: (page - 1) * SIZE }),
    stockTotals(ctx.shop.id),
  ]);
  const cols = fields.filter((f) => f.showInList).slice(0, 3);
  const showCost = canSeeCost(ctx.role, ctx.shop.settings);
  const edit = can(ctx.role, "editProducts");
  const owner = can(ctx.role, "deleteRecords");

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
              {sort && <input type="hidden" name="sort" value={sort} />}
              {sizeParam && <input type="hidden" name="size" value={sizeParam} />}
              {off && <input type="hidden" name="off" value="1" />}
              <select name="cat" defaultValue={sp.cat ?? ""} className="input w-auto">
                <option value="">{t("সব ক্যাটাগরি")}</option>
                {cats.map((c) => <option key={c.id} value={c.id}>{t(c.name)}</option>)}
              </select>
              <button className="btn-secondary">{t("দেখান")}</button>
            </form>
            <Link href={`/products?${new URLSearchParams(Object.entries({ q: sp.q, cat: sp.cat, sort, size: sizeParam, low: sp.low === "1" ? undefined : "1" }).filter(([, v]) => v) as [string, string][]).toString()}`} className={`btn-secondary whitespace-nowrap ${sp.low === "1" ? "border-amber-400 bg-amber-50" : ""}`}>
              {t("কম স্টক")} {totals.low ? `(${toBn(totals.low)})` : ""}
            </Link>
            {(owner || off) && (totals.off > 0 || off) && (
              <Link href={off ? "/products" : "/products?off=1"} className={`btn-secondary whitespace-nowrap ${off ? "border-slate-500 bg-slate-100" : ""}`}>
                {t("বন্ধ করা মাল")} ({toBn(totals.off)})
              </Link>
            )}
            {sp.low === "1" && totals.low > 0 && (
              <a href="/products/export?low=1" className="btn-secondary whitespace-nowrap">{t("কেনার তালিকা (Excel)")}</a>
            )}
          </div>
        </div>

        <ProductList
          rows={list.rows.map((p) => toListRow(p, showCost))}
          total={list.count}
          offset={(page - 1) * SIZE}
          q={sp.q ?? ""}
          serverQ={sp.q ?? ""}
          cols={cols.map((c) => ({ key: c.key, label: c.label }))}
          showCost={showCost}
          defaultLow={ctx.shop.settings.defaultLowStock ?? null}
          catId={sp.cat || null}
          lowOnly={sp.low === "1"}
          sort={sort ?? null}
          params={{ cat: sp.cat, low: sp.low, size: sizeParam, off: off ? "1" : undefined }}
          bulk={owner ? { categories: cats.map((c) => ({ id: c.id, name: c.name })), fields: fields.map((f) => ({ key: f.key, label: f.label })) } : null}
          inactiveView={off}
          liveMax={SIZE}
          catNames={Object.fromEntries(cats.map((c) => [c.id, c.name]))}
          empty={
            <Empty>
              {off ? t("কোনো বন্ধ করা মাল নেই") : sp.q || sp.cat || sp.low ? t("কিছু পাওয়া যায়নি") : (
                <>{t("এখনো কোনো প্রোডাক্ট নেই।")} {edit && <><Link className="text-brand-700 underline" href="/products/new">{t("একটা যোগ করুন")}</Link> {t("অথবা")} <Link className="text-brand-700 underline" href="/products/import">{t("Excel থেকে ইমপোর্ট করুন")}</Link>।</>}</>
              )}
            </Empty>
          }
          footer={<Pager page={page} total={list.count} size={SIZE} sizes={SIZES} params={{ q: sp.q, cat: sp.cat, low: sp.low, sort, off: off ? "1" : undefined }} />}
        />
      </PageBody>
    </>
  );
}
