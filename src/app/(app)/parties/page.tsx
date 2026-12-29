import { t as tr } from "@/lib/i18n";
import Link from "next/link";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { listParties, partyCategories } from "@/server/parties";
import { CategoryFilter } from "./category-filter";
import { tk, toBn } from "@/lib/format";
import { PageBody, PageHeader, Empty } from "@/components/page";
import { SearchBox } from "@/components/search-box";
import { Pager } from "@/components/pager";

const SIZE = 50;

export default async function PartiesPage({ searchParams }: { searchParams: Promise<{ q?: string; type?: string; cat?: string; page?: string }> }) {
  const ctx = await requireCtx("editParties");
  const sp = await searchParams;
  const seeSuppliers = can(ctx.role, "purchase");
  const type = !seeSuppliers ? "customer" : sp.type === "supplier" || sp.type === "customer" ? sp.type : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const cat = sp.cat?.trim() || undefined;
  const [list, cats] = await Promise.all([
    listParties(ctx.shop.id, { q: sp.q, type, category: cat, limit: SIZE, offset: (page - 1) * SIZE }),
    partyCategories(ctx.shop.id, type),
  ]);
  const tab = (t: string | undefined, label: string) => (
    <Link href={t ? `/parties?type=${t}` : "/parties"} className={`rounded-lg px-3 py-1.5 text-sm ${type === t ? "bg-brand-600 text-ink-900" : "bg-white text-slate-700 border border-slate-300"}`}>{label}</Link>
  );
  return (
    <>
      <PageHeader
        title={tr("কাস্টমার ও সাপ্লায়ার")}
        actions={
          <>
            {seeSuppliers && <Link href="/parties/import" className="btn-secondary">{tr("Excel ইমপোর্ট")}</Link>}
            {seeSuppliers && <a href="/parties/export" className="btn-secondary">{tr("Excel এক্সপোর্ট")}</a>}
            <Link href={`/parties/new${type ? `?type=${type}` : ""}`} className="btn-primary">{tr("+ নতুন")}</Link>
          </>
        }
      />
      <PageBody className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {seeSuppliers && <div className="flex gap-1">{tab(undefined, tr("সব"))}{tab("customer", tr("কাস্টমার"))}{tab("supplier", tr("সাপ্লায়ার"))}</div>}
          {cats.length > 0 && <CategoryFilter categories={cats} value={cat ?? ""} />}
          <SearchBox placeholder={tr("নাম, ফোন, ইমেইল বা ঠিকানা")} />
        </div>
        {list.rows.length === 0 ? (
          <Empty actions={sp.q || cat ? undefined : [{ href: `/parties/new${type ? `?type=${type}` : ""}`, label: tr("+ নতুন যোগ করুন"), primary: true }, { href: "/parties/import", label: tr("Excel থেকে আনুন") }]}>
            {sp.q || cat ? tr("কেউ নেই") : tr("কাস্টমার আর সাপ্লায়ার এখানে থাকবে, সাথে কার কাছে কত বাকি।")}
          </Empty>
        ) : (
          <div className="card overflow-x-auto">
            <table className="table">
              <thead><tr><th>{tr("নাম")}</th><th>{tr("ধরন")}</th><th>{tr("ক্যাটাগরি")}</th><th>{tr("ফোন")}</th><th className="text-right">{tr("ব্যালান্স")}</th></tr></thead>
              <tbody>
                {list.rows.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td><Link href={`/parties/${p.id}`} className="font-medium hover:text-brand-700">{p.name}</Link></td>
                    <td className="text-slate-600">{p.type === "customer" ? tr("কাস্টমার") : tr("সাপ্লায়ার")}</td>
                    <td className="text-slate-600">{p.category ?? ""}</td>
                    <td className="text-slate-600">{p.phone ? toBn(p.phone) : ""}</td>
                    <td className="text-right">
                      {p.balance > 0 ? <span className="text-amber-700">{tr("পাওনা")} {tk(p.balance)}</span> : p.balance < 0 ? <span className="text-red-600">{tr("দেনা")} {tk(-p.balance)}</span> : <span className="text-slate-400">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={page} total={list.count} size={SIZE} params={{ q: sp.q, type, cat }} />
      </PageBody>
    </>
  );
}
