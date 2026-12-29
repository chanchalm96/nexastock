import { t } from "@/lib/i18n";
import Link from "next/link";

export function PageHeader({ title, sub, actions, back }: { title: string; sub?: React.ReactNode; actions?: React.ReactNode; back?: string }) {
  return (
    <div className="no-print mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-1 lg:px-6 lg:pt-6">
      <div className="min-w-0">
        {back && <Link href={back} className="text-sm text-slate-500 hover:underline">{t("← ফিরে যান")}</Link>}
        <h1 className="truncate text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
        {sub && <div className="text-sm text-slate-500">{sub}</div>}
      </div>
      {actions && <div className="flex w-full flex-wrap gap-2 sm:w-auto max-sm:[&>*]:flex-auto max-sm:[&>*]:px-2.5! max-sm:[&>*]:text-sm! max-sm:[&>*]:whitespace-nowrap">{actions}</div>}
    </div>
  );
}

export function PageBody({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-7xl p-4 lg:p-6 ${className}`}>{children}</div>;
}

// খালি পাতা: কী থাকবে এক লাইনে, আর পরের কাজের একটা-দুটো বোতাম
export function Empty({ children, actions }: { children: React.ReactNode; actions?: { href: string; label: string; primary?: boolean }[] }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
      <div>{children}</div>
      {actions && actions.length > 0 && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {actions.map((a) => <Link key={a.href} href={a.href} className={a.primary ? "btn-primary" : "btn-secondary"}>{a.label}</Link>)}
        </div>
      )}
    </div>
  );
}

export function Stat({ label, value, tone = "default", href, sub }: { label: string; value: React.ReactNode; tone?: "default" | "good" | "bad" | "warn"; href?: string; sub?: string }) {
  const color = { default: "text-slate-900", good: "text-brand-700", bad: "text-red-600", warn: "text-amber-600" }[tone];
  const inner = (
    <div className="card h-full p-4">
      <div className="text-sm text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${color}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
  return href ? <Link href={href} className="block hover:opacity-90">{inner}</Link> : inner;
}
