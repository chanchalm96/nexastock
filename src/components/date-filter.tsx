import { t as tr } from "@/lib/i18n";
import Link from "next/link";
import { addDays, monthStart, todayDhaka } from "@/lib/format";
import { DateInput } from "@/components/date-input";

// তারিখের ফিল্টার: আজ, গতকাল, এই মাস, বা নিজের পছন্দের সময়
export function DateFilter({ from, to, extra = {}, children }: { from: string; to: string; extra?: Record<string, string | undefined>; children?: React.ReactNode }) {
  const today = todayDhaka();
  const presets: [string, string, string][] = [
    [tr("আজ"), today, today],
    [tr("গতকাল"), addDays(today, -1), addDays(today, -1)],
    [tr("৭ দিন"), addDays(today, -6), today],
    [tr("এই মাস"), monthStart(today), today],
  ];
  const qs = (f: string, t: string) => {
    const p = new URLSearchParams(Object.entries(extra).filter(([, v]) => v) as [string, string][]);
    p.set("from", f);
    p.set("to", t);
    return `?${p.toString()}`;
  };
  return (
    <form className="no-print flex flex-wrap items-end gap-2">
      {Object.entries(extra).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
      <div className="flex flex-wrap gap-1">
        {presets.map(([label, f, t]) => (
          <Link key={label} href={qs(f, t)} className={`rounded-lg border px-3 py-2 text-sm ${from === f && to === t ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-300 bg-white"}`}>
            {label}
          </Link>
        ))}
      </div>
      <DateInput key={`f${from}`} name="from" defaultValue={from} className="w-auto" />
      <span className="pb-2 text-slate-500">–</span>
      <DateInput key={`t${to}`} name="to" defaultValue={to} className="w-auto" />
      {children}
      <button className="btn-secondary">{tr("দেখান")}</button>
    </form>
  );
}

export function readRange(sp: { from?: string; to?: string }, def: "today" | "month" = "month") {
  const today = todayDhaka();
  const ok = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const from = ok(sp.from) ? sp.from! : def === "today" ? today : monthStart(today);
  const to = ok(sp.to) ? sp.to! : today;
  return { from, to };
}
