import { t, trMap } from "@/lib/i18n";
import Link from "next/link";
import { requireCtx } from "@/lib/auth";
import { listActivity } from "@/server/activity";
import { dateText, timeText, todayDhaka } from "@/lib/format";
import { Empty, PageBody, PageHeader } from "@/components/page";

const LABEL: Record<string, string> = trMap({
  sale_void: "বিক্রি বাতিল",
  sale_edit: "বিক্রি এডিট",
  sale_return: "মাল ফেরত",
  purchase_void: "কেনা বাতিল",
  purchase_edit: "কেনা এডিট",
  expense_void: "খরচ বাতিল",
  order_cancel: "অর্ডার বাতিল",
  stock_adjust: "স্টক বদল",
  price_change: "দাম বদল",
  product_bulk: "প্রোডাক্ট একসাথে বদল",
  cash_adjust: "নগদ যোগ/তোলা",
  cash_count: "নগদ গোনা",
  settings: "সেটিংস",
  member: "ইউজার",
  promise: "বাকির তারিখ",
});

const TONE: Record<string, string> = {
  sale_void: "bg-red-50 text-red-700",
  purchase_void: "bg-red-50 text-red-700",
  purchase_edit: "bg-amber-50 text-amber-700",
  expense_void: "bg-red-50 text-red-700",
  sale_edit: "bg-amber-50 text-amber-700",
  price_change: "bg-amber-50 text-amber-700",
  product_bulk: "bg-amber-50 text-amber-700",
  stock_adjust: "bg-amber-50 text-amber-700",
};

function link(action: string, ref: string | null) {
  if (!ref) return null;
  if (action.startsWith("sale_void") || action === "sale_edit") return `/sales/${ref}`;
  if (action === "purchase_void" || action === "purchase_edit") return `/purchases/${ref}`;
  if (action === "stock_adjust" || action === "price_change") return `/products/${ref}`;
  if (action === "promise") return `/parties/${ref}`;
  if (action === "order_cancel") return `/orders/${ref}`;
  return null;
}

// মালিকের জন্য: কে কখন কোন বিল বাতিল/এডিট করল, স্টক বা দাম বদলাল
export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ a?: string; before?: string }> }) {
  const ctx = await requireCtx("users");
  const sp = await searchParams;
  const action = sp.a && sp.a in LABEL ? sp.a : undefined;
  const before = sp.before ? new Date(sp.before) : undefined;
  const rows = await listActivity(ctx.shop.id, { action, before: before && !isNaN(before.getTime()) ? before : undefined, limit: 100 });
  const today = todayDhaka();
  const chip = (a: string | undefined, label: string) => (
    <Link key={a ?? "all"} href={a ? `/activity?a=${a}` : "/activity"} className={`shrink-0 rounded-lg px-3 py-1.5 text-sm ${action === a ? "bg-brand-600 text-ink-900" : "border border-slate-300 bg-white"}`}>{label}</Link>
  );
  return (
    <>
      <PageHeader title={t("কে কী বদলাল")} sub={t("বিল বাতিল-এডিট, স্টক ও দাম বদল, নগদ, সেটিংস আর ইউজারের খাতা")} />
      <PageBody className="max-w-4xl space-y-4">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {chip(undefined, t("সব"))}
          {["sale_void", "sale_edit", "stock_adjust", "price_change", "cash_adjust", "cash_count", "member"].map((a) => chip(a, LABEL[a]))}
        </div>
        {rows.length === 0 ? (
          <Empty>{t("এখনো কিছু নেই। কেউ বিল বাতিল বা এডিট করলে, স্টক বা দাম বদলালে এখানে লেখা থাকবে।")}</Empty>
        ) : (
          <div className="card divide-y divide-slate-100">
            {rows.map((r) => {
              const href = link(r.action, r.refId);
              const d = new Date(r.createdAt.getTime() + 6 * 3600_000).toISOString().slice(0, 10);
              return (
                <div key={r.id} className="flex items-start gap-3 p-3">
                  <span className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-xs ${TONE[r.action] ?? "bg-slate-100 text-slate-600"}`}>{LABEL[r.action] ?? r.action}</span>
                  <div className="min-w-0 flex-1">
                    {href ? <Link href={href} className="hover:text-brand-700">{r.summary}</Link> : <span>{r.summary}</span>}
                    <div className="text-xs text-slate-500">{r.user ?? t("অজানা")} · {d === today ? t("আজ") : dateText(d)} {timeText(r.createdAt)}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {rows.length === 100 && (
          <Link href={`/activity?${action ? `a=${action}&` : ""}before=${encodeURIComponent(rows[rows.length - 1].createdAt.toISOString())}`} className="btn-secondary">{t("আরও পুরোনো")}</Link>
        )}
      </PageBody>
    </>
  );
}
