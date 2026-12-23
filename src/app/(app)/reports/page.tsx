import { t as tr } from "@/lib/i18n";
import Link from "next/link";
import { requireCtx } from "@/lib/auth";
import { profitLoss } from "@/server/reports";
import { stockTotals } from "@/server/products";
import { isTableReport, reportTable, TABLE_REPORTS, type Cell, type ColType, type TableReport } from "@/server/report-tables";
import { qtyText, tk, toBn } from "@/lib/format";
import { PageBody, PageHeader, Stat } from "@/components/page";
import { DateFilter, readRange } from "@/components/date-filter";
import { PrintButton } from "@/components/print-button";

const TABS: [string, string][] = [["profit", "লাভ-ক্ষতি"], ...Object.entries(TABLE_REPORTS)];

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ tab?: string; from?: string; to?: string }> }) {
  const ctx = await requireCtx("reports");
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "profit";
  const { from, to } = readRange(sp);

  return (
    <>
      <PageHeader
        title={tr("রিপোর্ট")}
        actions={
          <>
            {tab !== "profit" && <a href={`/reports/export?tab=${tab}&from=${from}&to=${to}`} className="btn-secondary no-print">Excel</a>}
            <PrintButton />
          </>
        }
      />
      <PageBody className="space-y-4">
        <div className="no-print flex flex-wrap gap-1">
          {TABS.map(([k, label]) => (
            <Link key={k} href={`/reports?tab=${k}&from=${from}&to=${to}`} className={`rounded-lg px-3 py-1.5 text-sm ${tab === k ? "bg-brand-600 text-ink-900" : "border border-slate-300 bg-white"}`}>{tr(label)}</Link>
          ))}
        </div>
        {tab !== "stock" && <DateFilter from={from} to={to} extra={{ tab }} />}
        {tab === "profit" && <Profit shopId={ctx.shop.id} from={from} to={to} />}
        {isTableReport(tab) && <Table shopId={ctx.shop.id} tab={tab} from={from} to={to} />}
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
        {row(tr("বিক্রি ({0}টা)", toBn(p.count)), p.total)}
        {p.returns > 0 && row(tr("বাদ: বিক্রি ফেরত"), -p.returns)}
        {row(tr("নিট বিক্রি"), p.netSales, "font-semibold")}
        {row(tr("বাদ: বিক্রি হওয়া মালের কেনা দাম"), -p.cogs)}
        {row(tr("মোট লাভ (গ্রস)"), p.gross, "font-semibold")}
        {p.expenseRows.map((e) => row(tr("বাদ: {0}", e.category ?? "অন্যান্য খরচ"), -e.total, "text-slate-600"))}
        {p.collectionDiscount > 0 && row(tr("বাদ: বাকি আদায়ে ছাড়"), -p.collectionDiscount, "text-slate-600")}
        <div className={`flex justify-between pt-2 text-lg font-bold ${p.net >= 0 ? "text-brand-700" : "text-red-600"}`}>
          <span>{p.net >= 0 ? tr("নিট লাভ") : tr("নিট ক্ষতি")}</span><span>{tk(Math.abs(p.net))}</span>
        </div>
      </div>
      <div className="grid content-start gap-3 sm:grid-cols-2">
        <Stat label={tr("বাকিতে বিক্রি (এই সময়ে)")} value={tk(p.due)} tone="warn" />
        <Stat label={tr("মোট খরচ")} value={tk(p.expenses)} />
        <Stat label={tr("বিক্রিতে দেওয়া ছাড়")} value={tk(p.discount)} />
        <Stat label={tr("লাভের হার")} value={p.netSales ? `${toBn(Math.round((p.gross / p.netSales) * 100))}%` : "—"} />
      </div>
      <p className="text-xs text-slate-500 lg:col-span-2">{tr("লাভ হিসাব হয় প্রতিটা বিক্রির সময়ের গড় কেনা দাম ধরে।")}</p>
    </div>
  );
}

async function Table({ shopId, tab, from, to }: { shopId: string; tab: TableReport; from: string; to: string }) {
  const [t, totals] = await Promise.all([reportTable(shopId, tab, from, to), tab === "stock" ? stockTotals(shopId) : null]);
  const fmt = (v: Cell, type: ColType) => (typeof v !== "number" ? v : type === "money" ? tk(v) : type === "qty" ? qtyText(v) : toBn(v));
  return (
    <div className="space-y-4">
      {totals && (
        <div className="grid grid-cols-3 gap-3">
          <Stat label={tr("প্রোডাক্ট")} value={tr("{0}টা", toBn(totals.items))} />
          <Stat label={tr("স্টকের দাম (কেনা দামে)")} value={tk(totals.value)} />
          <Stat label={tr("কম স্টক")} value={tr("{0}টা", toBn(totals.low))} tone={totals.low ? "bad" : "default"} href="/products?low=1" />
        </div>
      )}
      {t.rows.length === 0 ? (
        <p className="text-slate-500">{tr("এই সময়ে কিছু নেই।")}</p>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>{t.columns.map((c, i) => <th key={i} className={c.type === "text" ? "" : "text-right"}>{c.label}</th>)}</tr>
            </thead>
            <tbody>
              {t.rows.map((r, i) => (
                <tr key={i}>
                  {r.cells.map((v, j) => (
                    <td key={j} className={t.columns[j].type === "text" ? "" : `text-right ${typeof v === "number" && v < 0 ? "text-red-600" : ""}`}>
                      {j === 0 && r.href ? <Link href={r.href}>{fmt(v, t.columns[j].type)}</Link> : fmt(v, t.columns[j].type)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            {t.total && (
              <tfoot>
                <tr className="font-semibold">{t.total.map((v, j) => <td key={j} className={t.columns[j].type === "text" ? "" : "text-right"}>{fmt(v, t.columns[j].type)}</td>)}</tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </div>
  );
}
