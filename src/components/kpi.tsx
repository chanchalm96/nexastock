import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { toBn } from "@/lib/format";

export type Tone = "brand" | "rose" | "amber" | "sky" | "violet" | "slate";

const TONES: Record<Tone, { box: string; icon: string }> = {
  brand: { box: "bg-brand-50/70 ring-brand-100", icon: "bg-brand-600 text-ink-900" },
  rose: { box: "bg-rose-50/70 ring-rose-100", icon: "bg-rose-500 text-white" },
  amber: { box: "bg-amber-50/70 ring-amber-100", icon: "bg-amber-500 text-white" },
  sky: { box: "bg-sky-50/70 ring-sky-100", icon: "bg-sky-500 text-white" },
  violet: { box: "bg-violet-50/70 ring-violet-100", icon: "bg-violet-500 text-white" },
  slate: { box: "bg-white ring-slate-200", icon: "bg-ink-800 text-white" },
};

// ড্যাশবোর্ডের সংখ্যার টাইল: আইকন, নাম, বড় সংখ্যা, আর আগের সময়ের তুলনা
export function Kpi({ label, value, icon: I, tone = "slate", change, note, href, money = true }: {
  label: string;
  value: React.ReactNode;
  icon: LucideIcon;
  tone?: Tone;
  change?: number | null;
  note?: React.ReactNode;
  href?: string;
  money?: boolean;
}) {
  const t = TONES[tone];
  const body = (
    <div className={`h-full rounded-2xl p-3 ring-1 transition sm:p-4 ${t.box} ${href ? "hover:shadow-sm hover:ring-slate-300" : ""}`}>
      <div className="flex items-center gap-2">
        <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${t.icon}`}><I className="h-4 w-4" strokeWidth={2} /></span>
        <span className="min-w-0 flex-1 text-[13px] leading-tight text-slate-600">{label}</span>
        {change !== undefined && change !== null && (
          <span className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-medium ${change >= 0 ? "bg-white/80 text-brand-700" : "bg-white/80 text-rose-600"}`}>
            {change >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {toBn(Math.abs(change))}%
          </span>
        )}
      </div>
      <div className={`mt-2 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl ${money ? "money" : ""}`}>{value}</div>
      {note && <div className="mt-0.5 text-xs leading-snug text-slate-500">{note}</div>}
    </div>
  );
  return href ? <Link href={href} className="block h-full">{body}</Link> : body;
}

// সাদা কার্ড, উপরে শিরোনাম আর ডানে ছোট লিংক
export function Panel({ title, action, children, className = "" }: { title: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
        {action && <div className="text-sm">{action}</div>}
      </div>
      {children}
    </section>
  );
}
