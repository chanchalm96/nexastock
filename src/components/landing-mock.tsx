// হোম পাতার ছোট ছোট নমুনা ছবি (আসল ছবি নয়, হালকা HTML), যাতে দোকানদার দেখে বোঝেন অ্যাপে কী আছে।
// সব লেখা src/lib/site.ts-এর ui থেকে, তাই বাংলা আর ইংরেজি দুই পাতাতেই চলে।
import { Check, CloudOff, CloudUpload, MessageCircle, Search, FileSpreadsheet, Camera, Printer, ShieldCheck } from "lucide-react";
import type { Copy } from "@/lib/site";

type UI = Copy["ui"];

// ফোনের ফ্রেমে ড্যাশবোর্ড
export function PhoneMock({ ui }: { ui: UI }) {
  return (
    <div className="relative mx-auto w-[260px] rounded-[2.2rem] border-[10px] border-ink-900 bg-ink-900 shadow-2xl sm:w-[280px]" aria-hidden>
      <div className="absolute top-1.5 left-1/2 h-4 w-20 -translate-x-1/2 rounded-full bg-black" />
      <div className="overflow-hidden rounded-[1.6rem] bg-white text-ink-900">
        <div className="bg-brand-500 px-4 pt-8 pb-4 text-ink-900">
          <div className="flex items-center justify-between text-xs font-medium">
            <span>{ui.shop}</span>
            <img src="/brand/mark.svg" alt="" width={18} height={18} className="h-[18px] w-[18px] brightness-0" />
          </div>
          <div className="mt-2 text-[11px] opacity-80">{ui.dashboard}</div>
          <div className="text-2xl font-bold">{ui.todaySalesV}</div>
          <div className="text-[11px] opacity-80">{ui.todaySales}</div>
        </div>
        <div className="grid grid-cols-2 gap-2 p-3">
          {[
            [ui.todayProfit, ui.todayProfitV, "text-brand-700"],
            [ui.receivable, ui.receivableV, "text-amber-600"],
            [ui.cash, ui.cashV, "text-ink-900"],
            [ui.lowStock, ui.products[1].value, "text-red-600"],
          ].map(([l, v, c]) => (
            <div key={l} className="rounded-xl bg-slate-50 p-2.5">
              <div className="text-[10px] text-slate-500">{l}</div>
              <div className={`text-sm font-bold ${c}`}>{v}</div>
            </div>
          ))}
        </div>
        <div className="mx-3 flex h-16 items-end gap-1 rounded-xl bg-slate-50 p-2">
          {[35, 55, 45, 70, 50, 90, 65].map((h, i) => (
            <div key={i} className="flex-1 rounded-t bg-brand-400" style={{ height: `${h}%` }} />
          ))}
        </div>
        <div className="space-y-1.5 p-3">
          {ui.dueRows.slice(0, 2).map((r) => (
            <div key={r.name} className="flex justify-between rounded-lg border border-slate-100 px-2.5 py-1.5 text-[11px]">
              <span>{r.name}</span>
              <span className="font-semibold">{r.value}</span>
            </div>
          ))}
        </div>
        <div className="px-3 pb-4">
          <div className="rounded-xl bg-ink-900 py-2 text-center text-xs font-semibold text-white">{ui.newSale}</div>
        </div>
      </div>
    </div>
  );
}

// রসিদ
export function ReceiptMock({ ui, compact = false }: { ui: UI; compact?: boolean }) {
  return (
    <div className={`rounded-xl border border-slate-200 bg-white p-3 font-mono text-[11px] text-slate-700 shadow-lg ${compact ? "w-52" : "w-60"}`} aria-hidden>
      <div className="text-center font-sans text-xs font-bold text-ink-900">{ui.shop}</div>
      <div className="mb-2 text-center text-[10px] text-slate-400">{ui.billNo}</div>
      <div className="space-y-1 border-y border-dashed border-slate-300 py-2">
        {ui.billItems.map((b) => (
          <div key={b.name} className="flex justify-between gap-2">
            <span className="truncate">{b.name} ×{b.note}</span>
            <span>{b.value}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 space-y-0.5">
        <div className="flex justify-between font-bold text-ink-900"><span>{ui.total}</span><span>{ui.totalV}</span></div>
        <div className="flex justify-between"><span>{ui.paid}</span><span>{ui.paidV}</span></div>
        <div className="flex justify-between text-red-600"><span>{ui.due}</span><span>{ui.dueV}</span></div>
      </div>
      {!compact && (
        <div className="mt-2 flex items-center justify-center gap-1.5 rounded-lg bg-[#25d366]/15 py-1.5 font-sans text-[11px] font-medium text-[#128c4a]">
          <MessageCircle className="h-3.5 w-3.5" /> {ui.sendWa}
        </div>
      )}
    </div>
  );
}

export function Pill({ icon, text, tone = "dark" }: { icon: "offline" | "synced" | "check"; text: string; tone?: "dark" | "light" }) {
  const Icon = icon === "offline" ? CloudOff : icon === "synced" ? CloudUpload : Check;
  return (
    <div className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium shadow-lg ${tone === "dark" ? "bg-ink-900 text-white" : "bg-white text-ink-900"}`} aria-hidden>
      <Icon className={`h-4 w-4 ${icon === "offline" ? "text-amber-400" : "text-brand-400"}`} /> {text}
    </div>
  );
}

// বাকির খাতা + WhatsApp তাগাদা
export function DuesMock({ ui, withMsg = true }: { ui: UI; withMsg?: boolean }) {
  return (
    <div className="w-full max-w-xs space-y-2" aria-hidden>
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-lg">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-semibold text-ink-900">{ui.dueList}</span>
          <span className="text-slate-400">{ui.receivableV}</span>
        </div>
        {ui.dueRows.map((r) => (
          <div key={r.name} className="flex items-center gap-2 border-t border-slate-100 py-1.5 text-[11px]">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-50 text-[10px] font-bold text-brand-700">{r.name.slice(0, 1)}</span>
            <span className="flex-1">{r.name}</span>
            <span className="font-semibold">{r.value}</span>
            <span className="rounded-md bg-[#25d366]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#128c4a]">{ui.remind}</span>
          </div>
        ))}
      </div>
      {withMsg && (
        <div className="ml-6 rounded-2xl rounded-tl-sm bg-[#dcf8c6] p-2.5 text-[11px] text-ink-800 shadow">
          <div className="mb-0.5 flex items-center gap-1 text-[10px] font-semibold text-[#128c4a]"><MessageCircle className="h-3 w-3" /> WhatsApp</div>
          {ui.waMsg}
        </div>
      )}
    </div>
  );
}

// বাংলায় লিখে সার্চ
export function SearchMock({ ui }: { ui: UI }) {
  return (
    <div className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-3 shadow-lg" aria-hidden>
      <div className="flex items-center gap-2 rounded-xl border border-brand-400 px-2.5 py-1.5 text-xs">
        <Search className="h-3.5 w-3.5 text-slate-400" /> <span className="font-medium">{ui.search}</span>
        <span className="ml-auto h-3.5 w-px animate-pulse bg-ink-900" />
      </div>
      {ui.products.map((p) => {
        const n = Number(p.value.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))));
        return (
          <div key={p.name} className="flex items-center justify-between border-b border-slate-100 py-1.5 text-[11px] last:border-0">
            <div>
              <div className="font-medium text-ink-900">{p.name}</div>
              <div className="text-[10px] text-slate-400">{p.note}</div>
            </div>
            <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${n === 0 ? "bg-red-50 text-red-600" : n < 5 ? "bg-amber-50 text-amber-700" : "bg-brand-50 text-brand-700"}`}>
              {n > 0 && n < 5 ? `${ui.lowStock} ${p.value}` : `${ui.inStock} ${p.value}`}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function ReportsMock({ ui }: { ui: UI }) {
  return (
    <div className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-3 shadow-lg" aria-hidden>
      <div className="text-[10px] text-slate-500">{ui.profitLabel}</div>
      <div className="text-xl font-bold text-brand-700">{ui.profitV}</div>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {ui.reports.map((r) => (
          <div key={r} className="rounded-lg bg-slate-50 px-2 py-1.5 text-[10px] text-slate-700">{r}</div>
        ))}
      </div>
    </div>
  );
}

export function PurchaseMock({ ui }: { ui: UI }) {
  return (
    <div className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-3 shadow-lg" aria-hidden>
      {ui.purchaseRows.map((r) => (
        <div key={r.name} className="flex justify-between border-b border-slate-100 py-1.5 text-[11px]">
          <span>{r.name} ×{r.note}</span>
          <span className="font-semibold">{r.value}</span>
        </div>
      ))}
      <div className="mt-2 flex items-center gap-1.5 text-[10px] font-medium text-brand-700"><Check className="h-3.5 w-3.5" /> {ui.avgCost}</div>
    </div>
  );
}

export function RolesMock({ ui }: { ui: UI }) {
  return (
    <div className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-3 shadow-lg" aria-hidden>
      {ui.roles.map((r, i) => (
        <div key={r.name} className="flex items-center gap-2 border-b border-slate-100 py-1.5 text-[11px] last:border-0">
          <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ${i === 0 ? "bg-ink-900 text-white" : "bg-brand-50 text-brand-700"}`}>{r.name.slice(0, 1)}</span>
          <span className="font-medium">{r.name}</span>
          <span className="ml-auto text-[10px] text-slate-500">{r.value}</span>
        </div>
      ))}
      <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-slate-500"><ShieldCheck className="h-3.5 w-3.5 text-brand-700" /> {ui.canSeeCost}</div>
    </div>
  );
}

export function SaleMock({ ui }: { ui: UI }) {
  return (
    <div className="w-full max-w-xs" aria-hidden>
      <ReceiptMock ui={ui} />
    </div>
  );
}

export function NotebookMock({ ui }: { ui: UI }) {
  return (
    <div className="flex w-full max-w-xs items-center gap-2" aria-hidden>
      <div className="w-1/2 -rotate-2 rounded-lg border border-amber-200 bg-amber-50 p-2 font-mono text-[10px] leading-5 text-slate-700 shadow" style={{ backgroundImage: "repeating-linear-gradient(transparent 0 19px, #fcd34d55 19px 20px)" }}>
        <div className="mb-1 flex items-center gap-1 font-sans text-[10px] font-semibold text-amber-700"><Camera className="h-3 w-3" /> {ui.notebook}</div>
        {ui.notebookLines.map((l) => <div key={l}>{l}</div>)}
      </div>
      <div className="w-1/2 rounded-lg border border-slate-200 bg-white p-2 text-[10px] shadow-lg">
        {ui.billItems.map((b) => (
          <div key={b.name} className="flex justify-between gap-1 border-b border-slate-100 py-1 last:border-0">
            <span className="truncate">{b.name}</span>
            <Check className="h-3 w-3 shrink-0 text-brand-700" />
          </div>
        ))}
        <div className="mt-1 font-medium text-brand-700">{ui.matched}</div>
      </div>
    </div>
  );
}

export function ImportMock({ lang }: { lang: "bn" | "en" }) {
  const rows = lang === "bn"
    ? [["নাম", "কোড", "স্টক"], ["Brake Shoe", "36531", "২৪"], ["Engine Oil", "EO-1L", "১২"]]
    : [["Name", "Code", "Stock"], ["Brake Shoe", "36531", "24"], ["Engine Oil", "EO-1L", "12"]];
  return (
    <div className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-3 shadow-lg" aria-hidden>
      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-ink-900"><FileSpreadsheet className="h-4 w-4 text-[#1d6f42]" /> products.xlsx</div>
      <div className="overflow-hidden rounded-lg border border-slate-200 text-[10px]">
        {rows.map((r, i) => (
          <div key={i} className={`grid grid-cols-3 ${i === 0 ? "bg-slate-50 font-semibold" : "border-t border-slate-100"}`}>
            {r.map((c) => <div key={c} className="px-2 py-1">{c}</div>)}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-[10px] font-medium text-brand-700"><Check className="h-3.5 w-3.5" /> {lang === "bn" ? "কলাম নিজে চিনেছে" : "Columns recognised"}</div>
    </div>
  );
}

export function PrintMock({ ui }: { ui: UI }) {
  return (
    <div className="relative flex items-end gap-3" aria-hidden>
      <ReceiptMock ui={ui} compact />
      <div className="flex flex-col gap-2">
        {["58 mm", "80 mm", "A5", "A4"].map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-[11px] font-medium shadow"><Printer className="h-3.5 w-3.5 text-brand-700" /> {s}</span>
        ))}
      </div>
    </div>
  );
}
