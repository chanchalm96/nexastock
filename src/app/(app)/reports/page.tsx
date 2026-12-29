import { t as tr } from "@/lib/i18n";
import Link from "next/link";
import { requireCtx } from "@/lib/auth";
import { profitLoss } from "@/server/reports";
import { stockTotals } from "@/server/products";
import { isTableReport, reportTable, TABLE_REPORTS, type Cell, type ColType, type TableReport } from "@/server/report-tables";
import { dateText, qtyText, tk, toBn } from "@/lib/format";
import { PageBody, PageHeader, Stat } from "@/components/page";
import { DateFilter, readRange } from "@/components/date-filter";
import { PrintButton } from "@/components/print-button";
import { ShareButtons } from "@/components/share-buttons";
import { restockList } from "@/server/restock";
import {
  ArrowLeftRight, BadgePercent, ClipboardCheck, ClipboardList, Banknote, Boxes, CalendarDays, ChevronRight, Landmark, PieChart, Receipt, Scale,
  ShoppingCart, Smartphone, TrendingUp, UserRound, Users, Wallet, WalletCards, PackageSearch, type LucideIcon,
} from "lucide-react";

const TABS: [string, string][] = [["profit", "লাভ-ক্ষতি"], ...Object.entries(TABLE_REPORTS)];

// রিপোর্টের কার্ড: ভাগ, আইকন আর এক লাইনের বিবরণ
const GROUPS: { title: string; items: { key: string; icon: LucideIcon; desc: string; href?: string }[] }[] = [
  {
    title: "লেনদেন",
    items: [
      { key: "sales", icon: Receipt, desc: "তারিখ ধরে প্রতিটা বিক্রির বিল" },
      { key: "purchases", icon: ShoppingCart, desc: "তারিখ ধরে প্রতিটা কেনার বিল" },
      { key: "profit", icon: TrendingUp, desc: "বিক্রি, কেনা দাম, খরচ আর নিট লাভ" },
      { key: "sale_profit", icon: BadgePercent, desc: "প্রতিটা বিক্রিতে কত লাভ হলো" },
      { key: "daybook", icon: CalendarDays, desc: "একদিনের সব লেনদেন এক পাতায়", href: "/daybook" },
    ],
  },
  {
    title: "অর্ডার",
    items: [
      { key: "sales_orders", icon: ClipboardList, desc: "কাস্টমারের অর্ডার আর কত দেওয়া হলো" },
      { key: "purchase_orders", icon: ClipboardCheck, desc: "সাপ্লায়ারকে দেওয়া অর্ডার আর কত এলো" },
      { key: "sales_order_diff", icon: Scale, desc: "অর্ডারে যা চাওয়া আর যা দেওয়া হলো তার তফাত" },
      { key: "purchase_order_diff", icon: Scale, desc: "অর্ডারে যা চাওয়া আর যা এলো তার তফাত" },
    ],
  },
  {
    title: "টাকার হিসাব",
    items: [
      { key: "cashflow", icon: ArrowLeftRight, desc: "কোন মাধ্যমে কত ঢুকল আর বের হলো" },
      { key: "mobile_banking", icon: Smartphone, desc: "বিকাশ, নগদ, রকেটের লেনদেন" },
      { key: "bank", icon: Landmark, desc: "ব্যাংক মাধ্যমে লেখা লেনদেন" },
      { key: "cash_adjust", icon: Banknote, desc: "হাতে নগদ মিলিয়ে যা বদলানো হয়েছে" },
      { key: "balance_sheet", icon: Scale, desc: "সম্পদ, দেনা আর মালিকের মূলধন" },
    ],
  },
  {
    title: "বিস্তারিত",
    items: [
      { key: "items", icon: PieChart, desc: "কোন প্রোডাক্ট কত বিক্রি হলো" },
      { key: "customers", icon: Users, desc: "কোন কাস্টমার কত কিনল" },
      { key: "sellers", icon: UserRound, desc: "কোন কর্মচারী কত বিক্রি করল" },
      { key: "purchase_items", icon: PackageSearch, desc: "কোন প্রোডাক্ট কত কেনা হলো" },
      { key: "suppliers", icon: WalletCards, desc: "কোন সাপ্লায়ার থেকে কত কেনা" },
      { key: "expenses", icon: Wallet, desc: "কোন খাতে কত খরচ" },
      { key: "stock", icon: Boxes, desc: "এখনকার স্টক আর তার দাম" },
      { key: "reorder", icon: ShoppingCart, desc: "কম স্টক আর বিক্রির গতি দেখে কেনার তালিকা, সাপ্লায়ারকে WhatsApp" },
      { key: "expiry", icon: CalendarDays, desc: "যেসব মালের মেয়াদ শেষ বা ৬০ দিনের মধ্যে শেষ হবে" },
    ],
  },
];
const LABEL: Record<string, string> = Object.fromEntries(TABS);

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ tab?: string; from?: string; to?: string }> }) {
  const ctx = await requireCtx("reports");
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : null;
  const { from, to } = readRange(sp);

  if (!tab) {
    return (
      <>
        <PageHeader title={tr("রিপোর্ট")} />
        <PageBody className="space-y-6">
          {GROUPS.map((g) => (
            <section key={g.title}>
              <h2 className="mb-3 text-sm font-semibold tracking-wide text-slate-500 uppercase">{tr(g.title)}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {g.items.map((it) => (
                  <Link
                    key={it.key}
                    href={it.href ?? `/reports?tab=${it.key}`}
                    className="card group flex items-center gap-3 p-4 transition hover:border-brand-500 hover:shadow-md"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                      <it.icon className="h-5 w-5" strokeWidth={1.9} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{it.key === "daybook" ? tr("Day Book") : tr(LABEL[it.key])}</span>
                      <span className="block truncate text-xs text-slate-500">{tr(it.desc)}</span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-brand-700" />
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </PageBody>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={tr(LABEL[tab])}
        back="/reports"
        actions={
          <>
            {tab !== "profit" && tab !== "balance_sheet" && <a href={`/reports/export?tab=${tab}&from=${from}&to=${to}`} className="btn-secondary no-print">Excel</a>}
            <PrintButton />
          </>
        }
      />
      <PageBody className="space-y-4">
        {tab !== "stock" && tab !== "balance_sheet" && tab !== "reorder" && tab !== "expiry" && <DateFilter from={from} to={to} extra={{ tab }} />}
        {tab === "balance_sheet" && <p className="text-sm text-slate-500">{tr("আজ পর্যন্ত হিসাব। স্টক আর পাওনা-দেনা এখনকার অবস্থা ধরে।")}</p>}
        {tab === "reorder" && <ReorderSuppliers shop={ctx.shop} />}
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
        {p.delivery > 0 && row(tr("বাদ: ডেলিভারি চার্জ (লাভে ধরা হয় না)"), -p.delivery)}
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
  const fmt = (v: Cell, type: ColType) => {
    if (typeof v === "number") return type === "money" ? tk(v) : type === "qty" ? qtyText(v) : toBn(v);
    if (type === "date" && v) return dateText(v);
    return /^(#\d+|\d+%?)$/.test(v) ? toBn(v) : v;
  };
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
                <tr key={i} className={r.strong ? "bg-slate-50 font-semibold" : ""}>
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

// কেনার তালিকা সাপ্লায়ার অনুযায়ী ভাগ করে, প্রতিটা সাপ্লায়ারকে WhatsApp-এ অর্ডারের লেখা
async function ReorderSuppliers({ shop }: { shop: { id: string; name: string } }) {
  const list = await restockList(shop.id);
  if (list.length === 0) return <p className="text-sm text-slate-500">{tr("এখন কেনার মতো কিছু নেই। কম স্টকের সীমা সেটিংসে বা প্রোডাক্টে দেওয়া থাকলে সেই হিসাবেও দেখাবে।")}</p>;
  const groups = new Map<string, { name: string; phone: string | null; items: typeof list }>();
  for (const r of list) {
    const k = r.supplierId ?? "";
    if (!groups.has(k)) groups.set(k, { name: r.supplierName ?? tr("সাপ্লায়ার জানা নেই"), phone: r.supplierPhone, items: [] });
    groups.get(k)!.items.push(r);
  }
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 no-print">
      {[...groups.entries()].map(([k, g]) => {
        const text = [tr("আসসালামু আলাইকুম, {0} থেকে অর্ডার:", shop.name), "", ...g.items.map((i, n) => `${toBn(n + 1)}. ${i.name}${i.code ? ` (${i.code})` : ""} – ${qtyText(i.need)} ${i.unit ?? ""}`.trim()), "", tr("দাম আর কবে দিতে পারবেন জানাবেন। ধন্যবাদ।")].join("\n");
        return (
          <div key={k || "none"} className="card p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate font-semibold">{g.name}</div>
                <div className="text-xs text-slate-500">{tr("{0}টা মাল", toBn(g.items.length))}</div>
              </div>
              {k && <div className="flex gap-1.5"><ShareButtons compact phone={g.phone} text={text} label={tr("অর্ডার পাঠান")} /></div>}
            </div>
            <ul className="mt-2 space-y-0.5 text-sm text-slate-600">
              {g.items.slice(0, 6).map((i) => <li key={i.id} className="truncate">{i.name} · {qtyText(i.need)}</li>)}
              {g.items.length > 6 && <li className="text-xs text-slate-400">{tr("…আরও {0}টা", toBn(g.items.length - 6))}</li>}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
