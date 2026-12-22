import Link from "next/link";
import { requireCtx } from "@/lib/auth";
import { listSales } from "@/server/sales";
import { listMembers } from "@/server/users";
import { can } from "@/lib/permissions";
import { dateText, tk, toBn } from "@/lib/format";
import { PageBody, PageHeader, Empty, Stat } from "@/components/page";
import { DateFilter, readRange } from "@/components/date-filter";
import { Pager } from "@/components/pager";

const SIZE = 50;

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; q?: string; status?: string; seller?: string; page?: string }> }) {
  const ctx = await requireCtx("sell");
  const sp = await searchParams;
  const { from, to } = readRange(sp, "today");
  const page = Math.max(1, Number(sp.page) || 1);
  const status = sp.status === "due" || sp.status === "paid" ? sp.status : undefined;
  const manager = can(ctx.role, "viewCost");
  const seller = manager ? sp.seller || undefined : undefined;
  const [list, members] = await Promise.all([
    listSales(ctx.shop.id, { from, to, q: sp.q, status, sellerId: seller, limit: SIZE, offset: (page - 1) * SIZE }),
    manager ? listMembers(ctx.shop.id) : Promise.resolve([]),
  ]);
  const qs = new URLSearchParams(Object.entries({ from, to, q: sp.q ?? "", status: status ?? "", seller: seller ?? "" }).filter(([, v]) => v)).toString();

  return (
    <>
      <PageHeader
        title="বিক্রির তালিকা"
        actions={
          <>
            {manager && <a href={`/sales/export?${qs}`} className="btn-secondary">Excel</a>}
            <Link href="/sales/new" className="btn-primary">+ নতুন বিক্রি</Link>
          </>
        }
      />
      <PageBody className="space-y-4">
        <DateFilter from={from} to={to} extra={{ status, seller }}>
          <input name="q" defaultValue={sp.q} placeholder="ইনভয়েস নং বা কাস্টমার" className="input w-48" />
          <select name="status" defaultValue={status ?? ""} className="input w-auto">
            <option value="">সব</option>
            <option value="due">বাকি আছে</option>
            <option value="paid">পরিশোধিত</option>
          </select>
          {members.length > 1 && (
            <select name="seller" defaultValue={seller ?? ""} className="input w-auto">
              <option value="">সব বিক্রেতা</option>
              {members.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
            </select>
          )}
        </DateFilter>
        <div className="grid grid-cols-3 gap-3">
          <Stat label="বিক্রি" value={`${toBn(list.count)}টা`} />
          <Stat label="মোট টাকা" value={tk(list.total)} tone="good" />
          <Stat label="বাকি" value={tk(list.due)} tone={list.due ? "warn" : "default"} />
        </div>
        {list.rows.length === 0 ? (
          <Empty>এই সময়ে কোনো বিক্রি নেই</Empty>
        ) : (
          <div className="card overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>ইনভয়েস</th>
                  <th>তারিখ</th>
                  <th>কাস্টমার</th>
                  {members.length > 1 && <th>বিক্রেতা</th>}
                  <th className="text-right">মোট</th>
                  <th className="text-right">বাকি</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {list.rows.map(({ sale: s, party, seller: by }) => (
                  <tr key={s.id} className={s.voidedAt ? "text-slate-400 line-through" : "hover:bg-slate-50"}>
                    <td><Link href={`/sales/${s.id}`} className="font-medium text-brand-700">#{toBn(s.invoiceNo)}</Link></td>
                    <td className="whitespace-nowrap">{dateText(s.date)}</td>
                    <td>{party ?? s.customerName ?? <span className="text-slate-400">নগদ বিক্রি</span>}</td>
                    {members.length > 1 && <td className="text-slate-600">{by ?? "—"}</td>}
                    <td className="text-right">{tk(s.total)}{s.returnedTotal > 0 && <div className="text-xs text-slate-500">ফেরত {tk(s.returnedTotal)}</div>}</td>
                    <td className="text-right">
                      {s.voidedAt ? <span className="badge bg-slate-100 no-underline">বাতিল</span> : s.due > 0 ? <span className="badge bg-amber-50 text-amber-700">{tk(s.due)}</span> : <span className="badge bg-brand-50 text-brand-700">পরিশোধিত</span>}
                    </td>
                    <td className="text-right"><a href={`/sales/${s.id}/print`} target="_blank" className="text-slate-500 hover:text-slate-900" title="প্রিন্ট">🖨</a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={page} total={list.count} size={SIZE} params={{ from, to, q: sp.q, status, seller }} />
      </PageBody>
    </>
  );
}
