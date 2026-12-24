import { toBn } from "@/lib/format";
import { t as tr } from "@/lib/i18n";
import type { ShopStatus } from "@/server/admin-stats";

export const STATUS: Record<ShopStatus, { label: string; cls: string }> = {
  active: { label: "পেইড", cls: "bg-brand-50 text-brand-700 ring-brand-100" },
  trial: { label: "ট্রায়াল", cls: "bg-sky-50 text-sky-700 ring-sky-100" },
  grace: { label: "গ্রেসে", cls: "bg-amber-50 text-amber-700 ring-amber-100" },
  expired: { label: "মেয়াদ শেষ", cls: "bg-rose-50 text-rose-600 ring-rose-100" },
  suspended: { label: "বন্ধ", cls: "bg-slate-200 text-slate-700 ring-slate-300" },
};

export function StatusBadge({ status }: { status: ShopStatus }) {
  const s = STATUS[status];
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${s.cls}`}>{tr(s.label)}</span>;
}

export function AdminPage({ title, sub, actions, children }: { title: string; sub?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 lg:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
          {sub && <p className="text-sm text-slate-500">{sub}</p>}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}

// "৩ দিন আগে" ধরনের লেখা
export function ago(iso: string | Date | null | undefined): string {
  if (!iso) return tr("কখনো না");
  const t = typeof iso === "string" ? new Date(iso.replace(" ", "T")) : iso;
  const mins = Math.floor((Date.now() - t.getTime()) / 60000);
  if (mins < 2) return tr("এইমাত্র");
  if (mins < 60) return tr("{0} মিনিট আগে", toBn(mins));
  const h = Math.floor(mins / 60);
  if (h < 24) return tr("{0} ঘণ্টা আগে", toBn(h));
  const d = Math.floor(h / 24);
  if (d < 30) return tr("{0} দিন আগে", toBn(d));
  return tr("{0} মাস আগে", toBn(Math.floor(d / 30)));
}
