import Link from "next/link";
import {
  AlertTriangle, ArrowDownLeft, ArrowUpRight, Banknote, BookOpen, Boxes, CalendarRange, HandCoins, PackageX,
  Plus, Receipt, ShoppingCart, TrendingUp, Wallet,
} from "lucide-react";
import { hasRecoveryCode } from "@/server/recovery";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { salesSummary } from "@/server/reports";
import { shopDashboard } from "@/server/dashboard";
import { dateText, qtyText, tk, toBn, todayDhaka } from "@/lib/format";
import { methodLabel } from "@/lib/business-types";
import { Kpi, Panel } from "@/components/kpi";
import { BarChart, Legend } from "@/components/charts";
import { MoneyPrivacy } from "@/components/money-privacy";

const DAYS = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি"];
const FULL_DAYS = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];
const IN = "#12a37a";
const OUT = "#f43f5e";

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", hour: "numeric", hour12: false }).format(new Date()));
  if (h >= 5 && h < 12) return "শুভ সকাল";
  if (h >= 12 && h < 17) return "শুভ দুপুর";
  if (h >= 17 && h < 20) return "শুভ সন্ধ্যা";
  return "শুভ রাত্রি";
}

function SaleBadge({ total, due }: { total: number; due: number }) {
  if (due <= 0) return <span className="badge bg-brand-50 text-brand-700">পরিশোধ</span>;
  if (due >= total) return <span className="badge bg-rose-50 text-rose-600">বাকি</span>;
  return <span className="badge bg-amber-50 text-amber-700">আংশিক বাকি</span>;
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ welcome?: string; denied?: string; range?: string }> }) {
  const ctx = await requireCtx();
  const sp = await searchParams;
  const full = can(ctx.role, "reports");
  const needCode = ctx.role === "owner" && !(await hasRecoveryCode(ctx.user.id));
  const today = todayDhaka();
  const first = ctx.user.name.split(" ")[0];

  const actions = [
    can(ctx.role, "sell") && { href: "/sales/new", label: "নতুন বিক্রি", icon: Receipt, primary: true },
    can(ctx.role, "purchase") && { href: "/purchases/new", label: "কেনা", icon: ShoppingCart },
    can(ctx.role, "collectDue") && { href: "/dues", label: "বাকি আদায়", icon: HandCoins },
    can(ctx.role, "expense") && { href: "/expenses", label: "খরচ", icon: Wallet },
  ].filter(Boolean) as { href: string; label: string; icon: typeof Receipt; primary?: boolean }[];

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="truncate text-xl font-bold text-slate-900 sm:text-2xl">{greeting()}, {first}</h1>
        <p className="text-sm text-slate-500">{ctx.shop.name} · {dateText(today)}, {FULL_DAYS[new Date(`${today}T00:00:00Z`).getUTCDay()]}</p>
      </div>
      <div className="flex items-center gap-2">
        {full && <MoneyPrivacy />}
        {actions.map((a) => (
          <Link key={a.href} href={a.href} className={`hidden h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium sm:inline-flex ${a.primary ? "bg-brand-600 text-white hover:bg-brand-700" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>
            <a.icon className="h-4 w-4" />{a.label}
          </Link>
        ))}
      </div>
    </div>
  );

  // ফোনে বড় বোতামের সারি
  const quick = (
    <div className="grid grid-cols-4 gap-2 sm:hidden">
      {actions.map((a) => (
        <Link key={a.href} href={a.href} className={`flex flex-col items-center gap-1.5 rounded-2xl py-3 text-xs font-medium ${a.primary ? "bg-brand-600 text-white" : "border border-slate-200 bg-white text-slate-700"}`}>
          <a.icon className="h-5 w-5" />{a.label}
        </Link>
      ))}
    </div>
  );

  const notices = (
    <>
      {sp.welcome && (
        <div className="rounded-2xl border border-brand-100 bg-brand-50 p-4">
          <div className="font-semibold text-brand-700">স্বাগতম, {ctx.user.name}!</div>
          <div className="text-sm text-slate-600">
            শুরু করতে <Link href="/products/new" className="underline">প্রোডাক্ট যোগ করুন</Link> বা <Link href="/products/import" className="underline">Excel থেকে ইমপোর্ট করুন</Link>। হাতে কত নগদ আছে সেটা <Link href="/cash" className="underline">ক্যাশ</Link> পেজে লিখে রাখুন।
          </div>
        </div>
      )}
      {sp.denied && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">ওই পেজ দেখার অনুমতি আপনার নেই।</p>}
      {needCode && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>পাসওয়ার্ড ভুলে গেলে নিজে ফেরত পেতে একটা রিকভারি কোড বানিয়ে লিখে রাখুন। <Link href="/account" className="font-medium underline">এখনই বানান</Link></span>
        </p>
      )}
    </>
  );

  if (!full) {
    const s = await salesSummary(ctx.shop.id, today, today);
    return (
      <div className="mx-auto max-w-7xl space-y-5 p-4 lg:p-6">
        {header}
        {notices}
        {quick}
        <div className="grid grid-cols-2 gap-3">
          <Kpi label={`আজকের বিক্রি (${toBn(s.count)}টা)`} value={tk(s.total - s.returns)} icon={TrendingUp} tone="brand" href="/sales" />
          <Kpi label="আজ বাকিতে" value={tk(s.due)} icon={BookOpen} tone="amber" />
        </div>
      </div>
    );
  }

  const days = sp.range === "30" ? 30 : 7;
  const d = await shopDashboard(ctx.shop.id, days);
  const flowIn = d.series.reduce((a, x) => a + x.in, 0);
  const flowOut = d.series.reduce((a, x) => a + x.out, 0);
  const methods = Object.entries(d.balances).filter(([, v]) => v).sort((a, b) => (a[0] === "cash" ? -1 : b[0] === "cash" ? 1 : b[1] - a[1]));
  const moneyTotal = methods.reduce((a, [, v]) => a + v, 0);
  const labels = d.series.map((x) => (days === 7 ? DAYS[new Date(`${x.date}T00:00:00Z`).getUTCDay()] : toBn(Number(x.date.slice(8, 10)))));
  const empty = d.month.count === 0 && d.stock.products === 0;

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 lg:p-6">
      {header}
      {notices}
      {quick}

      {empty && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-600">
          <div className="mb-2 font-semibold text-slate-900">তিন ধাপে শুরু করুন</div>
          <ol className="space-y-1.5">
            <li>১. <Link href="/products/new" className="text-brand-700 underline">প্রোডাক্ট যোগ করুন</Link> বা <Link href="/products/import" className="text-brand-700 underline">Excel থেকে আনুন</Link></li>
            <li>২. <Link href="/cash" className="text-brand-700 underline">হাতে কত নগদ আছে</Link> লিখুন</li>
            <li>৩. <Link href="/sales/new" className="text-brand-700 underline">প্রথম বিক্রি</Link> করুন, এখানে সব হিসাব চলে আসবে</li>
          </ol>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label={`আজকের বিক্রি · ${toBn(d.today.count)}টা`} value={tk(d.today.total)} icon={TrendingUp} tone="brand" change={d.today.change} note="গতকালের তুলনায়" href="/sales" />
        <Kpi label="এই মাসের বিক্রি" value={tk(d.month.total)} icon={CalendarRange} tone="sky" change={d.month.change} note="গত মাসের একই সময়ের তুলনায়" href="/reports" />
        <Kpi label="এই মাসের লাভ" value={tk(d.month.profit)} icon={Banknote} tone={d.month.profit >= 0 ? "violet" : "rose"} note="খরচ বাদ দিয়ে" href="/reports" />
        <Kpi label="পাওনা (পাব)" value={tk(d.parties.receivable)} icon={ArrowDownLeft} tone="amber" note={`${toBn(d.parties.customers)} জন কাস্টমার`} href="/dues?side=receivable" />
        <Kpi label="দেনা (দেব)" value={tk(d.parties.payable)} icon={ArrowUpRight} tone="rose" note={`${toBn(d.parties.suppliers)} জন সাপ্লায়ার`} href="/dues?side=payable" />
        <Kpi label="হাতে নগদ" value={tk(d.balances.cash ?? 0)} icon={Wallet} tone="slate" note="ক্যাশ বাক্সে" href="/cash" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel
          className="lg:col-span-2"
          title={<>টাকা ঢোকা ও বের হওয়া <span className="font-normal text-slate-400">· শেষ {toBn(days)} দিন</span></>}
          action={
            <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs">
              {[7, 30].map((n) => (
                <Link key={n} href={n === 7 ? "/" : "/?range=30"} scroll={false} className={`rounded-md px-2.5 py-1 ${days === n ? "bg-white font-medium text-slate-900 shadow-sm" : "text-slate-500"}`}>{toBn(n)} দিন</Link>
              ))}
            </div>
          }
        >
          <BarChart labels={labels} every={days === 7 ? 1 : 5} series={[{ label: "ঢুকেছে", color: IN, values: d.series.map((x) => x.in) }, { label: "বের হয়েছে", color: OUT, values: d.series.map((x) => x.out) }]} />
          <Legend items={[{ label: "ঢুকেছে", color: IN, value: tk(flowIn) }, { label: "বের হয়েছে", color: OUT, value: tk(flowOut) }, { label: "পার্থক্য", color: "#94a3b8", value: tk(flowIn - flowOut) }]} />
        </Panel>

        <Panel title="টাকা কোথায় আছে" action={<Link href="/cash" className="text-brand-700">বিস্তারিত</Link>}>
          <div className="money text-2xl font-bold text-slate-900">{tk(moneyTotal)}</div>
          <div className="mb-3 text-xs text-slate-500">সব মাধ্যমে মোট</div>
          {methods.length === 0 ? <p className="text-sm text-slate-500">এখনো কোনো টাকার হিসাব নেই।</p> : (
            <ul className="space-y-2.5">
              {methods.map(([m, v]) => (
                <li key={m}>
                  <div className="flex justify-between text-sm"><span className="text-slate-600">{methodLabel(m)}</span><span className="money font-semibold">{tk(v)}</span></div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-brand-500" style={{ width: `${moneyTotal > 0 ? Math.max(2, Math.min(100, (v / moneyTotal) * 100)) : 0}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel className="lg:col-span-2" title="সাম্প্রতিক বিক্রি" action={<Link href="/sales" className="text-brand-700">সব দেখুন</Link>}>
          {d.recent.length === 0 ? <p className="text-sm text-slate-500">এখনো কোনো বিক্রি নেই।</p> : (
            <ul className="-mx-1 divide-y divide-slate-100">
              {d.recent.map((s) => (
                <li key={s.id}>
                  <Link href={`/sales/${s.id}`} className="flex items-center gap-3 rounded-lg px-1 py-2.5 hover:bg-slate-50">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-semibold text-slate-600">#{toBn(s.invoiceNo)}</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-slate-900">{s.customer || "নগদ কাস্টমার"}</div>
                      <div className="text-xs text-slate-500">{dateText(s.date)}</div>
                    </div>
                    <div className="text-right">
                      <div className="money text-sm font-semibold">{tk(s.total - s.returnedTotal)}</div>
                      <SaleBadge total={s.total} due={s.due} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="যাদের কাছে বেশি পাওনা" action={<Link href="/dues?side=receivable" className="text-brand-700">বাকির খাতা</Link>}>
          {d.topDue.length === 0 ? <p className="text-sm text-slate-500">কারো কাছে বাকি নেই।</p> : (
            <ul className="space-y-2.5">
              {d.topDue.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2">
                  <Link href={`/parties/${p.id}`} className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-900">{p.name}</div>
                    {p.phone && <div className="text-xs text-slate-500">{toBn(p.phone)}</div>}
                  </Link>
                  <span className="money shrink-0 text-sm font-semibold text-amber-700">{tk(p.balance)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <Panel title="স্টক" action={<Link href="/reports?tab=stock" className="text-brand-700">রিপোর্ট</Link>}>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-500"><Boxes className="h-3.5 w-3.5" />স্টকের দাম (কেনা)</div>
              <div className="money mt-1 font-bold">{tk(d.stock.value)}</div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-xs text-slate-500">বিক্রি দামে</div>
              <div className="money mt-1 font-bold">{tk(d.stock.saleValue)}</div>
            </div>
          </div>
          <div className="mt-3 flex justify-between text-sm"><span className="text-slate-600">প্রোডাক্ট</span><span className="font-semibold">{toBn(d.stock.products)}টা</span></div>
          <div className="mt-1.5 flex justify-between text-sm"><span className="text-slate-600">স্টক শেষ</span><Link href="/products?low=1" className={`font-semibold ${d.stock.outOfStock ? "text-rose-600" : ""}`}>{toBn(d.stock.outOfStock)}টা</Link></div>
          {d.dead.count > 0 && (
            <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
              <PackageX className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{toBn(d.dead.count)}টা মাল ৩০ দিনে একবারও বিক্রি হয়নি, <span className="money font-semibold">{tk(d.dead.value)}</span> আটকে আছে।</span>
            </div>
          )}
        </Panel>

        <Panel title="কম স্টক" action={<Link href="/products?low=1" className="text-brand-700">সব</Link>}>
          {d.low.length === 0 ? <p className="text-sm text-slate-500">সব মাল যথেষ্ট আছে।</p> : (
            <ul className="space-y-2">
              {d.low.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
                  <Link href={`/products/${p.id}`} className="truncate text-slate-800 hover:underline">{p.name}</Link>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${p.stock <= 0 ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-700"}`}>{qtyText(p.stock)} {p.unit}</span>
                </li>
              ))}
            </ul>
          )}
          {can(ctx.role, "purchase") && d.low.length > 0 && (
            <Link href="/purchases/new" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-700"><Plus className="h-4 w-4" />মাল কিনুন</Link>
          )}
        </Panel>

        <Panel title="এই মাসে বেশি বিক্রি" className="md:col-span-2 lg:col-span-1">
          {d.top.length === 0 ? <p className="text-sm text-slate-500">এই মাসে এখনো বিক্রি নেই।</p> : (
            <ul className="space-y-2.5">
              {d.top.map((t, i) => {
                const max = d.top[0].revenue || 1;
                return (
                  <li key={(t.productId ?? "") + t.name}>
                    <div className="flex justify-between gap-2 text-sm">
                      <span className="truncate"><span className="text-slate-400">{toBn(i + 1)}.</span> {t.name}</span>
                      <span className="money shrink-0 font-semibold">{tk(t.revenue)}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-sky-500" style={{ width: `${Math.max(3, (t.revenue / max) * 100)}%` }} /></div>
                      <span className="w-12 text-right text-xs text-slate-500">{qtyText(t.qty)}টা</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
