import { t } from "@/lib/i18n";
import Link from "next/link";
import { requireCtx } from "@/lib/auth";
import { listSales } from "@/server/sales";
import { listMembers } from "@/server/users";
import { can } from "@/lib/permissions";
import { dateText, timeText, tk, toBn } from "@/lib/format";
import { canEditSale } from "@/server/sales";
import { VoidButton } from "./[id]/void-button";
import { MoreVertical } from "lucide-react";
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
  const owner = can(ctx.role, "deleteRecords");
  const seller = manager ? sp.seller || undefined : undefined;
  const [list, members] = await Promise.all([
    listSales(ctx.shop.id, { from, to, q: sp.q, status, sellerId: seller, limit: SIZE, offset: (page - 1) * SIZE }),
    manager ? listMembers(ctx.shop.id) : Promise.resolve([]),
  ]);
  const qs = new URLSearchParams(Object.entries({ from, to, q: sp.q ?? "", status: status ?? "", seller: seller ?? "" }).filter(([, v]) => v)).toString();

  return (
    <>
      <PageHeader
        title={t("বিক্রির তালিকা")}
        actions={
          <>
            {manager && <a href={`/sales/export?${qs}`} className="btn-secondary">Excel</a>}
            <Link href="/sales/new" className="btn-primary">{t("+ নতুন বিক্রি")}</Link>
          </>
        }
      />
      <PageBody className="space-y-4">
        <DateFilter from={from} to={to} extra={{ status, seller }}>
          <input name="q" defaultValue={sp.q} placeholder={t("ইনভয়েস নং বা কাস্টমার")} className="input w-48" />
          <select name="status" defaultValue={status ?? ""} className="input w-auto">
            <option value="">{t("সব")}</option>
            <option value="due">{t("বাকি আছে")}</option>
            <option value="paid">{t("পরিশোধিত")}</option>
          </select>
          {members.length > 1 && (
            <select name="seller" defaultValue={seller ?? ""} className="input w-auto">
              <option value="">{t("সব বিক্রেতা")}</option>
              {members.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
            </select>
          )}
        </DateFilter>
        <div className="grid grid-cols-3 gap-3">
          <Stat label={t("বিক্রি")} value={t("{0}টা", toBn(list.count))} />
          <Stat label={t("মোট টাকা")} value={tk(list.total)} tone="good" />
          <Stat label={t("বাকি")} value={tk(list.due)} tone={list.due ? "warn" : "default"} />
        </div>
        {list.rows.length === 0 ? (
          <Empty actions={[{ href: "/sales/new", label: t("+ নতুন বিক্রি"), primary: true }]}>{t("এই সময়ে কোনো বিক্রি নেই")}</Empty>
        ) : (
          <>
            {/* বড় পর্দায় টেবিল */}
            <div className="card hidden overflow-visible md:block">
              <table className="table">
                <thead>
                  <tr>
                    <th>{t("ইনভয়েস")}</th>
                    <th>{t("তারিখ ও সময়")}</th>
                    <th>{t("কাস্টমার")}</th>
                    <th className="text-right">{t("মাল")}</th>
                    {members.length > 1 && <th>{t("বিক্রেতা")}</th>}
                    <th className="text-right">{t("মোট")}</th>
                    <th className="text-right">{t("জমা")}</th>
                    <th className="text-right">{t("অবস্থা")}</th>
                    <th className="w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((r) => (
                    <tr key={r.sale.id} className={r.sale.voidedAt ? "text-slate-400" : "hover:bg-slate-50"}>
                      <td><Link href={`/sales/${r.sale.id}`} className={`font-medium text-brand-700 ${r.sale.voidedAt ? "line-through" : ""}`}>#{toBn(r.sale.invoiceNo)}</Link></td>
                      <td className="whitespace-nowrap">
                        {dateText(r.sale.date)}
                        <div className="text-xs text-slate-500">{timeText(r.sale.createdAt)}</div>
                      </td>
                      <td>
                        {customerName(r)}
                        <div className="text-xs text-slate-500">{customerType(r)}</div>
                      </td>
                      <td className="text-right">{t("{0}টা", toBn(r.itemCount))}</td>
                      {members.length > 1 && <td className="text-slate-600">{r.seller ?? "—"}</td>}
                      <td className="text-right font-medium">
                        {tk(r.sale.total)}
                        {r.sale.returnedTotal > 0 && <div className="text-xs text-slate-500">{t("ফেরত")} {tk(r.sale.returnedTotal)}</div>}
                      </td>
                      <td className="text-right">{tk(r.sale.paid)}</td>
                      <td className="text-right"><StatusBadge s={r.sale} /></td>
                      <td className="text-right"><RowMenu s={r.sale} owner={owner} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* ফোনে কার্ড */}
            <div className="space-y-2 md:hidden">
              {list.rows.map((r) => (
                <div key={r.sale.id} className={`card flex items-stretch gap-3 p-3 ${r.sale.voidedAt ? "opacity-60" : ""}`}>
                  <Link href={`/sales/${r.sale.id}`} className="flex w-20 shrink-0 flex-col justify-center border-r border-slate-200 pr-3 text-brand-700">
                    <span className="font-medium">{shortDate(r.sale.date)}</span>
                    <span className="text-xs text-slate-500">{timeText(r.sale.createdAt)}</span>
                    <span className="text-xs text-slate-500">#{toBn(r.sale.invoiceNo)}</span>
                  </Link>
                  <Link href={`/sales/${r.sale.id}`} className="min-w-0 flex-1">
                    <div className="truncate font-medium">{customerName(r)}</div>
                    <div className="text-xs text-slate-500">{customerType(r)} · {t("{0}টা মাল", toBn(r.itemCount))}</div>
                    <div className="mt-1 font-semibold">{tk(r.sale.total)}</div>
                  </Link>
                  <div className="flex shrink-0 flex-col items-end justify-between">
                    <div className="flex items-center gap-1">
                      <StatusBadge s={r.sale} />
                      <RowMenu s={r.sale} owner={owner} />
                    </div>
                    {!r.sale.voidedAt && <span className="text-xs text-slate-500">{t("বাকি")} {tk(r.sale.due)}</span>}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
        <Pager page={page} total={list.count} size={SIZE} params={{ from, to, q: sp.q, status, seller }} />
      </PageBody>
    </>
  );
}

type Row = Awaited<ReturnType<typeof listSales>>["rows"][number];
type SaleRow = Row["sale"];

function customerName(r: Row) {
  return r.party ?? r.sale.customerName ?? t("নগদ বিক্রি");
}

// কাস্টমারের ধরন: খাতার কাস্টমার হলে তার ভাগ (খুচরা, মেকানিক...), না হলে নগদ বিক্রি
function customerType(r: Row) {
  if (!r.party) return r.sale.customerName ? t("নগদ বিক্রি") : t("হাঁটা কাস্টমার");
  return r.partyCategory ? t(r.partyCategory) : t("কাস্টমার");
}

function shortDate(iso: string) {
  const full = dateText(iso);
  return full.split(" ").slice(0, 2).join(" ");
}

function StatusBadge({ s }: { s: SaleRow }) {
  if (s.voidedAt) return <span className="badge bg-slate-100">{t("বাতিল")}</span>;
  if (s.due > 0) return <span className="badge bg-amber-50 text-amber-700">{t("বাকি")} {tk(s.due)}</span>;
  return <span className="badge bg-brand-50 text-brand-700">{t("পরিশোধিত")}</span>;
}

// প্রতিটা বিক্রির ⋮ মেনু: দেখা, এডিট, প্রিন্ট, মাল ফেরত, বাতিল
function RowMenu({ s, owner }: { s: SaleRow; owner: boolean }) {
  const canReturn = !s.voidedAt && s.returnedTotal < s.total;
  const item = "block px-3 py-2 text-sm hover:bg-slate-50";
  return (
    <details className="relative inline-block text-left">
      <summary className="flex h-8 w-8 cursor-pointer list-none items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 [&::-webkit-details-marker]:hidden" aria-label={t("আরও")}>
        <MoreVertical className="h-4 w-4" />
      </summary>
      <div className="absolute right-0 z-30 mt-1 w-44 overflow-hidden rounded-lg border border-slate-200 bg-(--nx-surface) py-1 shadow-lg">
        <Link href={`/sales/${s.id}`} className={item}>{t("বিস্তারিত")}</Link>
        {owner && canEditSale(s) && <Link href={`/sales/${s.id}/edit`} className={item}>{t("এডিট")}</Link>}
        <a href={`/sales/${s.id}/print`} target="_blank" className={item}>{t("🖨 প্রিন্ট")}</a>
        {canReturn && <Link href={`/returns/new?sale=${s.id}`} className={item}>{t("মাল ফেরত")}</Link>}
        {owner && !s.voidedAt && s.returnedTotal === 0 && <VoidButton id={s.id} menu />}
      </div>
    </details>
  );
}
