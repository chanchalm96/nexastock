import Link from "next/link";
import { hasRecoveryCode } from "@/server/recovery";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { dashboard, salesSummary } from "@/server/reports";
import { dateText, qtyText, tk, toBn, todayDhaka } from "@/lib/format";
import { methodLabel } from "@/lib/business-types";
import { PageBody, PageHeader, Stat } from "@/components/page";

const DAYS = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি"];

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ welcome?: string; denied?: string }> }) {
  const ctx = await requireCtx();
  const sp = await searchParams;
  const full = can(ctx.role, "reports");
  const needCode = ctx.role === "owner" && !(await hasRecoveryCode(ctx.user.id));

  const quick = (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {can(ctx.role, "sell") && <Link href="/sales/new" className="btn-primary py-4 text-lg">🧾 বিক্রি</Link>}
      {can(ctx.role, "purchase") && <Link href="/purchases/new" className="btn-secondary py-4 text-lg">🛒 কেনা</Link>}
      {can(ctx.role, "collectDue") && <Link href="/dues" className="btn-secondary py-4 text-lg">📒 বাকি আদায়</Link>}
      {can(ctx.role, "expense") && <Link href="/expenses" className="btn-secondary py-4 text-lg">💸 খরচ</Link>}
    </div>
  );

  const notices = (
    <>
      {sp.welcome && (
        <div className="card border-brand-100 bg-brand-50 p-4">
          <div className="font-semibold text-brand-700">স্বাগতম, {ctx.user.name}!</div>
          <div className="text-sm text-slate-600">
            শুরু করতে <Link href="/products/new" className="underline">প্রোডাক্ট যোগ করুন</Link> বা <Link href="/products/import" className="underline">Excel থেকে ইমপোর্ট করুন</Link>। হাতে কত নগদ আছে সেটা <Link href="/cash" className="underline">ক্যাশ</Link> পেজে লিখে রাখুন।
          </div>
        </div>
      )}
      {sp.denied && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">ওই পেজ দেখার অনুমতি আপনার নেই।</p>}
      {needCode && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          পাসওয়ার্ড ভুলে গেলে নিজে ফেরত পেতে একটা রিকভারি কোড বানিয়ে লিখে রাখুন। <Link href="/account" className="font-medium underline">এখনই বানান</Link>
        </p>
      )}
    </>
  );

  if (!full) {
    const today = todayDhaka();
    const s = await salesSummary(ctx.shop.id, today, today);
    return (
      <>
        <PageHeader title={ctx.shop.name} sub={dateText(today)} />
        <PageBody className="space-y-4">
          {notices}
          {quick}
          <div className="grid grid-cols-2 gap-3">
            <Stat label={`আজকের বিক্রি (${toBn(s.count)}টা)`} value={tk(s.total - s.returns)} tone="good" href="/sales" />
            <Stat label="আজ বাকিতে" value={tk(s.due)} tone={s.due ? "warn" : "default"} />
          </div>
        </PageBody>
      </>
    );
  }

  const d = await dashboard(ctx.shop.id);
  const max = Math.max(1, ...d.week.map((w) => w.total));
  const others = Object.entries(d.balances).filter(([m, v]) => m !== "cash" && v);

  return (
    <>
      <PageHeader title={ctx.shop.name} sub={dateText(todayDhaka())} />
      <PageBody className="space-y-6">
        {notices}
        {quick}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label={`আজকের বিক্রি (${toBn(d.today.count)}টা)`} value={tk(d.today.total - d.today.returns)} tone="good" href="/sales" />
          <Stat label="হাতে নগদ" value={tk(d.balances.cash ?? 0)} href="/cash" />
          <Stat label="মোট পাওনা" value={tk(d.receivable)} tone="warn" href="/dues?side=receivable" />
          <Stat label="মোট দেনা" value={tk(d.payable)} tone="bad" href="/dues?side=payable" />
        </div>
        {others.length > 0 && (
          <div className="flex flex-wrap gap-2 text-sm">
            {others.map(([m, v]) => <span key={m} className="rounded-full bg-white px-3 py-1 ring-1 ring-slate-200">{methodLabel(m)}: <b>{tk(v)}</b></span>)}
          </div>
        )}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="card p-4 lg:col-span-2">
            <div className="mb-3 flex items-baseline justify-between">
              <div className="font-semibold">শেষ ৭ দিনের বিক্রি</div>
              <Link href="/reports" className="text-sm text-brand-700">এই মাসের লাভ: {tk(d.month.net)}</Link>
            </div>
            <div className="flex h-40 items-end gap-2">
              {d.week.map((w) => (
                <div key={w.date} className="flex flex-1 flex-col items-center gap-1">
                  <div className="text-[10px] text-slate-500">{w.total ? tk(w.total).replace("৳", "") : ""}</div>
                  <div className="w-full rounded-t bg-brand-500" style={{ height: `${Math.max(2, (w.total / max) * 120)}px`, opacity: w.total ? 1 : 0.2 }} />
                  <div className="text-xs text-slate-500">{DAYS[new Date(`${w.date}T00:00:00Z`).getUTCDay()]}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="card p-4">
            <div className="mb-2 flex justify-between font-semibold"><span>কম স্টক</span><Link href="/products?low=1" className="text-sm font-normal text-brand-700">সব</Link></div>
            {d.low.length === 0 ? <p className="text-sm text-slate-500">সব ঠিক আছে।</p> : (
              <ul className="space-y-1 text-sm">
                {d.low.map((p) => (
                  <li key={p.id} className="flex justify-between gap-2"><Link href={`/products/${p.id}`} className="truncate">{p.name}</Link><span className="shrink-0 text-red-600">{qtyText(p.stock)} {p.unit}</span></li>
                ))}
              </ul>
            )}
          </div>
        </div>
        {d.top.length > 0 && (
          <div className="card p-4">
            <div className="mb-2 font-semibold">এই মাসে সবচেয়ে বেশি বিক্রি</div>
            <ul className="divide-y divide-slate-100 text-sm">
              {d.top.map((t) => (
                <li key={(t.productId ?? "") + t.name} className="flex justify-between py-1.5"><span>{t.name}</span><span className="text-slate-600">{qtyText(t.qty)}টা · {tk(t.revenue)}</span></li>
              ))}
            </ul>
          </div>
        )}
      </PageBody>
    </>
  );
}
