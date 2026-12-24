import { t as tr } from "@/lib/i18n";
import { toBn } from "@/lib/format";

// সার্ভারে আঁকা SVG কলাম চার্ট (জাভাস্ক্রিপ্ট লাগে না, ফোনে হালকা)।
// প্রতিটা দিনে একাধিক কলাম (যেমন ঢোকা আর বের হওয়া)।
export type Series = { label: string; color: string; values: number[] };

function short(n: number): string {
  const a = Math.abs(n);
  if (a >= 10000000) return toBn(+(n / 10000000).toFixed(1)) + tr(" কো");
  if (a >= 100000) return toBn(+(n / 100000).toFixed(1)) + tr(" লা");
  if (a >= 1000) return toBn(+(n / 1000).toFixed(1)) + tr(" হা");
  return toBn(Math.round(n));
}

export function BarChart({ labels, series, height = 200, every = 1, unit = 100 }: {
  labels: string[];
  series: Series[];
  height?: number;
  every?: number; // কতগুলো পরপর নিচের লেখা দেখাবে
  unit?: number; // মান কত দিয়ে ভাগ করে দেখাবে (পয়সা থেকে টাকা: ১০০)
}) {
  const W = 640;
  const H = height;
  const left = 44;
  const bottom = 24;
  const top = 8;
  const max = Math.max(0, ...series.flatMap((s) => s.values)) / unit;
  // চার ভাগের প্রতিটা ভাগ ১, ২, ৫, ১০... এর মতো গোল সংখ্যা (খালি চার্টেও ০, ১, ২, ৩, ৪)
  const raw = Math.max(1, max / 4);
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const seg = [1, 2, 5, 10].map((m) => m * pow).find((v) => v >= raw) ?? 10 * pow;
  const nice = seg * 4;
  const ticks = [0, 1, 2, 3, 4].map((i) => i * seg);
  const plotH = H - bottom - top;
  const slot = (W - left) / labels.length;
  const gap = Math.min(6, slot * 0.15);
  const barW = Math.max(2, (slot - gap * 2) / series.length - 2);
  const y = (v: number) => top + plotH - (v / unit / nice) * plotH;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="money h-auto w-full" role="img" aria-label={series.map((s) => s.label).join(", ")}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={left} x2={W} y1={y(t * unit)} y2={y(t * unit)} style={{ stroke: "var(--color-slate-200)" }} strokeDasharray={t ? "3 4" : undefined} />
          <text x={left - 6} y={y(t * unit) + 4} textAnchor="end" fontSize="11" style={{ fill: "var(--color-slate-400)" }}>{short(t)}</text>
        </g>
      ))}
      {labels.map((l, i) => (
        <g key={i}>
          {series.map((s, j) => {
            const v = s.values[i] ?? 0;
            const h = Math.max(v ? 2 : 0, top + plotH - y(v));
            return <rect key={j} x={left + i * slot + gap + j * (barW + 2)} y={top + plotH - h} width={barW} height={h} rx={Math.min(4, barW / 2)} fill={s.color}><title>{tr("{0} · {1}: ৳{2}", l, s.label, toBn(Math.round(v / unit)))}</title></rect>;
          })}
          {i % every === 0 && <text x={left + i * slot + slot / 2} y={H - 6} textAnchor="middle" fontSize="11" style={{ fill: "var(--color-slate-500)" }}>{l}</text>}
        </g>
      ))}
    </svg>
  );
}

export function Legend({ items }: { items: { label: string; color: string; value?: React.ReactNode }[] }) {
  return (
    <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
      {items.map((i) => (
        <div key={i.label} className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: i.color }} />
          <span className="text-slate-600">{i.label}</span>
          {i.value !== undefined && <span className="money font-semibold text-slate-900">{i.value}</span>}
        </div>
      ))}
    </div>
  );
}
