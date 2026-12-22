import Link from "next/link";
import { requireCtx } from "@/lib/auth";
import { profitLoss, itemSales } from "@/server/reports";
import { listProducts, stockTotals } from "@/server/products";
import { qtyText, tk, toBn } from "@/lib/format";
import { PageBody, PageHeader, Stat } from "@/components/page";
import { DateFilter, readRange } from "@/components/date-filter";
import { PrintButton } from "@/components/print-button";

const TABS = [
  ["profit", "লাভ-ক্ষতি"],
  ["items", "প্রোডাক্ট অনুযায়ী বিক্রি"],
  ["stock", "স্টকের হিসাব"],
] as const;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ tab?: string; from?: string; to?: string }> }) {
  const ctx = await requireCtx("reports");
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "profit";
  const { from, to } = readRange(sp);

  return (
    <>
      <PageHeader title="রিপোর্ট" actions={<PrintButton />} />
      <PageBody className="space-y-4">
        <div className="no-print flex flex-wrap gap-1">
          {TABS.map(([k, label]) => (
            <Link key={k} href={`/reports?tab=${k}&from=${from}&to=${to}`} className={`rounded-lg px-3 py-1.5 text-sm ${tab === k ? "bg-brand-600 text-white" : "border border-slate-300 bg-white"}`}>{label}</Link>
          ))}
        </div>
        {tab !== "stock" && <DateFilter from={from} to={to} extra={{ tab }} />}
        {tab === "profit" && <Profit shopId={ctx.shop.id} from={from} to={to} />}
        {tab === "items" && <Items shopId={ctx.shop.id} from={from} to={to} />}
        {tab === "stock" && <Stock shopId={ctx.shop.id} />}
      </PageBody>
    </>
  );
}

async function Profit({ shopId, from, to }: { shopId: string; from: string; to: string }) {
  const p = await profitLoss(shopId, from, to);
  const row = (label: string, v: number, cls = "") => (
    <div className={`flex justify-between py-1.5 ${cls}`}><span>{label}</span><span>{tk(v)}</span></div>
  );
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="card divide-y divide-slate-100 p-4">
        {row(`বিক্রি (${toBn(p.count)}টা)`, p.total)}
        {p.returns > 0 && row("বাদ: বিক্রি ফেরত", -p.returns)}
        {row("নিট বিক্রি", p.netSales, "font-semibold")}
        {row("বাদ: বিক্রি হওয়া মালের কেনা দাম", -p.cogs)}
        {row("মোট লাভ (গ্রস)", p.gross, "font-semibold")}
        {p.expenseRows.map((e) => row(`বাদ: ${e.category ?? "অন্যান্য খরচ"}`, -e.total, "text-slate-600"))}
        {p.collectionDiscount > 0 && row("বাদ: বাকি আদায়ে ছাড়", -p.collectionDiscount, "text-slate-600")}
        <div className={`flex justify-between pt-2 text-lg font-bold ${p.net >= 0 ? "text-brand-700" : "text-red-600"}`}>
          <span>{p.net >= 0 ? "নিট লাভ" : "নিট ক্ষতি"}</span><span>{tk(Math.abs(p.net))}</span>
        </div>
      </div>
      <div className="grid content-start gap-3 sm:grid-cols-2">
        <Stat label="বাকিতে বিক্রি (এই সময়ে)" value={tk(p.due)} tone="warn" />
        <Stat label="মোট খরচ" value={tk(p.expenses)} />
        <Stat label="বিক্রিতে দেওয়া ছাড়" value={tk(p.discount)} />
        <Stat label="লাভের হার" value={p.netSales ? `${toBn(Math.round((p.gross / p.netSales) * 100))}%` : "—"} />
      </div>
      <p className="text-xs text-slate-500 lg:col-span-2">লাভ হিসাব হয় প্রতিটা বিক্রির সময়ের গড় কেনা দাম ধরে।</p>
    </div>
  );
}

async function Items({ shopId, from, to }: { shopId: string; from: string; to: string }) {
  const rows = await itemSales(shopId, from, to, 200);
  if (!rows.length) return <p className="text-slate-500">এই সময়ে কোনো বিক্রি নেই।</p>;
  return (
    <div className="card overflow-x-auto">
      <table className="table">
        <thead><tr><th>প্রোডাক্ট</th><th className="text-right">বিক্রি হয়েছে</th><th className="text-right">টাকা</th><th className="text-right">লাভ</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={(r.productId ?? "") + r.name}>
              <td>{r.productId ? <Link href={`/products/${r.productId}`}>{r.name}</Link> : r.name}</td>
              <td className="text-right">{qtyText(r.qty)}</td>
              <td className="text-right">{tk(r.revenue)}</td>
              <td className={`text-right ${r.revenue - r.cost < 0 ? "text-red-600" : ""}`}>{tk(r.revenue - r.cost)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function Stock({ shopId }: { shopId: string }) {
  const [t, list] = await Promise.all([stockTotals(shopId), listProducts(shopId, { limit: 1000 })]);
  const rows = list.rows.filter((p) => !p.isService).sort((a, b) => b.stock * b.avgCost - a.stock * a.avgCost);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Stat label="প্রোডাক্ট" value={`${toBn(t.items)}টা`} />
        <Stat label="স্টকের দাম (কেনা দামে)" value={tk(t.value)} />
        <Stat label="কম স্টক" value={`${toBn(t.low)}টা`} tone={t.low ? "bad" : "default"} href="/products?low=1" />
      </div>
      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>প্রোডাক্ট</th><th className="text-right">স্টক</th><th className="text-right">গড় কেনা দাম</th><th className="text-right">স্টকের দাম</th><th className="text-right">বিক্রি দামে</th></tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td><Link href={`/products/${p.id}`}>{p.name}</Link>{p.code && <span className="text-xs text-slate-500"> · {p.code}</span>}</td>
                <td className={`text-right ${p.stock <= 0 ? "text-red-600" : ""}`}>{qtyText(p.stock)} {p.unit}</td>
                <td className="text-right">{tk(p.avgCost)}</td>
                <td className="text-right">{tk(Math.max(0, p.stock) * p.avgCost)}</td>
                <td className="text-right text-slate-500">{tk(Math.max(0, p.stock) * p.salePrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
