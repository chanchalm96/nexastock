"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { t } from "@/lib/i18n";
import { parseMoney, tk, toBn } from "@/lib/format";
import { syncCatalog } from "@/lib/product-cache";
import {
  bulkActiveAction,
  bulkCategoryAction,
  bulkDeleteAction,
  bulkFieldAction,
  bulkPriceAction,
  bulkPricePreviewAction,
} from "./actions";

type Panel = null | "cat" | "field" | "price" | "delete";
type Preview = { count: number; changed: number; belowCost: number; samples: { name: string; from: number; to: number }[] };

// বাছা মালের কাজের বার: নিচে স্থির, ফোনে নিচের মেনুর ঠিক উপরে
export function BulkBar({
  ids,
  categories,
  fields,
  inactiveView,
  onClear,
}: {
  ids: string[];
  categories: { id: string; name: string }[];
  fields: { key: string; label: string }[];
  inactiveView: boolean;
  onClear: () => void;
}) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [cat, setCat] = useState("");
  const [fieldKey, setFieldKey] = useState(fields.find((f) => f.key === "brand")?.key ?? fields[0]?.key ?? "");
  const [fieldVal, setFieldVal] = useState("");
  const [dir, setDir] = useState<1 | -1>(1);
  const [mode, setMode] = useState<"pct" | "amt">("pct");
  const [amount, setAmount] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const exportForm = useRef<HTMLFormElement>(null);

  const open = (p: Panel) => {
    setErr(null);
    setDone(null);
    setPreview(null);
    setPanel(panel === p ? null : p);
  };

  const finish = async (msg: string) => {
    setPanel(null);
    setPreview(null);
    setDone(msg);
    onClear();
    await syncCatalog(true).catch(() => {});
    router.refresh();
  };

  const go = async <T,>(fn: () => Promise<{ ok: true; data: T } | { ok: false; error: string }>, msg: (d: T) => string) => {
    setBusy(true);
    setErr(null);
    try {
      const r = await fn();
      if (!r.ok) setErr(r.error);
      else await finish(msg(r.data));
    } catch {
      setErr(t("নেটের সমস্যা, আবার চেষ্টা করুন"));
    } finally {
      setBusy(false);
    }
  };

  const change = () => {
    const raw = amount.trim();
    if (mode === "pct") {
      const v = Number(raw.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))));
      return Number.isFinite(v) && v > 0 ? { mode, dir, value: Math.round(v * 100) } : null;
    }
    const v = parseMoney(raw);
    return v > 0 ? { mode, dir, value: v } : null;
  };

  const n = ids.length;
  if (n === 0 && !done) return null;

  return (
    <div className="fixed inset-x-3 bottom-20 z-40 mx-auto max-w-4xl lg:bottom-4 lg:left-72">
      {panel && n > 0 && (
        <div className="card mb-2 space-y-3 p-4 shadow-lg">
          {panel === "cat" && (
            <div className="flex flex-wrap items-center gap-2">
              <select className="input w-auto min-w-48" value={cat} onChange={(e) => setCat(e.target.value)}>
                <option value="">{t("ক্যাটাগরি ছাড়া")}</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{t(c.name)}</option>)}
              </select>
              <button className="btn-primary" disabled={busy} onClick={() => go(() => bulkCategoryAction(ids, cat || null), (d) => t("{0}টা প্রোডাক্টের ক্যাটাগরি বদলানো হলো", toBn(d.count)))}>
                {t("বদলান")}
              </button>
            </div>
          )}
          {panel === "field" && (
            <div className="flex flex-wrap items-center gap-2">
              <select className="input w-auto" value={fieldKey} onChange={(e) => setFieldKey(e.target.value)}>
                {fields.map((f) => <option key={f.key} value={f.key}>{t(f.label)}</option>)}
              </select>
              <input className="input w-auto min-w-48 flex-1" value={fieldVal} onChange={(e) => setFieldVal(e.target.value)} placeholder={t("নতুন লেখা (খালি রাখলে মুছে যাবে)")} />
              <button className="btn-primary" disabled={busy || !fieldKey} onClick={() => go(() => bulkFieldAction(ids, fieldKey, fieldVal), (d) => t("{0}টা প্রোডাক্টে বদলানো হলো", toBn(d.count)))}>
                {t("বদলান")}
              </button>
            </div>
          )}
          {panel === "price" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex overflow-hidden rounded-lg border border-slate-200">
                  <button type="button" className={`px-3 py-2 text-sm ${dir === 1 ? "bg-brand-500 text-white" : ""}`} onClick={() => { setDir(1); setPreview(null); }}>{t("বাড়ান")}</button>
                  <button type="button" className={`px-3 py-2 text-sm ${dir === -1 ? "bg-brand-500 text-white" : ""}`} onClick={() => { setDir(-1); setPreview(null); }}>{t("কমান")}</button>
                </div>
                <input className="input w-28" inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setPreview(null); }} placeholder={mode === "pct" ? "১০" : "৫০"} />
                <div className="flex overflow-hidden rounded-lg border border-slate-200">
                  <button type="button" className={`px-3 py-2 text-sm ${mode === "pct" ? "bg-brand-500 text-white" : ""}`} onClick={() => { setMode("pct"); setPreview(null); }}>%</button>
                  <button type="button" className={`px-3 py-2 text-sm ${mode === "amt" ? "bg-brand-500 text-white" : ""}`} onClick={() => { setMode("amt"); setPreview(null); }}>৳</button>
                </div>
                {!preview && (
                  <button className="btn-secondary" disabled={busy} onClick={async () => {
                    const c = change();
                    if (!c) return setErr(t("সঠিক সংখ্যা দিন"));
                    setBusy(true); setErr(null);
                    const r = await bulkPricePreviewAction(ids, c).catch(() => null);
                    setBusy(false);
                    if (!r) setErr(t("নেটের সমস্যা, আবার চেষ্টা করুন"));
                    else if (!r.ok) setErr(r.error);
                    else setPreview(r.data);
                  }}>{t("আগে দেখুন")}</button>
                )}
              </div>
              <p className="text-xs text-slate-500">{t("শুধু বিক্রি দাম বদলাবে। গড় কেনা দাম, আগের বিল আর লাভ যেমন আছে তেমনই থাকবে।")}</p>
              {preview && (
                <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-sm">
                  <div>{t("{0}টার বিক্রি দাম বদলাবে", toBn(preview.changed))}</div>
                  {preview.samples.map((s) => (
                    <div key={s.name} className="flex justify-between gap-2 text-xs text-slate-600">
                      <span className="truncate">{s.name}</span>
                      <span className="whitespace-nowrap">{tk(s.from)} → <b>{tk(s.to)}</b></span>
                    </div>
                  ))}
                  {preview.belowCost > 0 && (
                    <div className="text-red-600">{t("{0}টার নতুন দাম কেনা দামের নিচে যাবে, সেগুলো বিক্রিতে আটকাবে", toBn(preview.belowCost))}</div>
                  )}
                  <button className="btn-primary" disabled={busy} onClick={() => {
                    const c = change();
                    if (c) go(() => bulkPriceAction(ids, c), (d) => t("{0}টা প্রোডাক্টের বিক্রি দাম বদলানো হলো", toBn(d.count)));
                  }}>{t("নিশ্চিত, দাম বদলান")}</button>
                </div>
              )}
            </div>
          )}
          {panel === "delete" && (
            <div className="space-y-2 text-sm">
              <p>{t("যে মালের কখনো কোনো বিক্রি, কেনা বা স্টক ছিল না, শুধু সেগুলো মুছবে।")}</p>
              <p className="text-slate-500">{t("যেগুলোর হিসাব আছে সেগুলো মুছবে না, বন্ধ হবে: তালিকা আর বিক্রিতে আসবে না, কিন্তু পুরোনো বিল, রিপোর্ট আর স্টকের দাম ঠিক থাকবে। \"বন্ধ করা মাল\" থেকে আবার চালু করা যায়।")}</p>
              <button className="btn-danger" disabled={busy} onClick={() => go(() => bulkDeleteAction(ids), (d) => {
                const parts = [];
                if (d.deleted) parts.push(t("{0}টা মোছা হলো", toBn(d.deleted)));
                if (d.archived) parts.push(t("{0}টা হিসাব আছে বলে বন্ধ করা হলো", toBn(d.archived)));
                return parts.join(", ") || t("কিছু বদলায়নি");
              })}>{t("নিশ্চিত, {0}টা মুছুন", toBn(n))}</button>
            </div>
          )}
          {err && <div className="text-sm text-red-600">{err}</div>}
        </div>
      )}
      <div className="card flex flex-wrap items-center gap-2 p-2 shadow-lg">
        {n > 0 ? (
          <>
            <span className="px-2 text-sm font-semibold">{t("{0}টা বাছা", toBn(n))}</span>
            <button className="btn-secondary px-2.5 py-1.5 text-xs" onClick={() => open("cat")}>{t("ক্যাটাগরি")}</button>
            {fields.length > 0 && (
              <button className="btn-secondary px-2.5 py-1.5 text-xs" onClick={() => open("field")}>{t(fields.find((f) => f.key === "brand")?.label ?? fields[0].label)}</button>
            )}
            <button className="btn-secondary px-2.5 py-1.5 text-xs" onClick={() => open("price")}>{t("দাম")}</button>
            <button className="btn-secondary px-2.5 py-1.5 text-xs" disabled={busy}
              onClick={() => go(() => bulkActiveAction(ids, inactiveView), (d) => inactiveView ? t("{0}টা চালু করা হলো", toBn(d.count)) : t("{0}টা বন্ধ করা হলো", toBn(d.count)))}>
              {inactiveView ? t("চালু করুন") : t("বন্ধ করুন")}
            </button>
            <button className="btn-secondary px-2.5 py-1.5 text-xs" onClick={() => exportForm.current?.submit()}>Excel</button>
            {!inactiveView && <button className="btn-secondary px-2.5 py-1.5 text-xs text-red-600" onClick={() => open("delete")}>{t("মুছুন")}</button>}
            <button className="ml-auto px-2 text-slate-500 hover:text-slate-900" aria-label={t("বাছাই বাদ")} onClick={() => { setPanel(null); onClear(); }}>✕</button>
            <form ref={exportForm} method="post" action="/products/export" className="hidden">
              <input type="hidden" name="ids" value={ids.join(",")} />
            </form>
          </>
        ) : (
          <>
            <span className="px-2 text-sm text-emerald-700">{done}</span>
            <button className="ml-auto px-2 text-slate-500 hover:text-slate-900" aria-label={t("বন্ধ")} onClick={() => setDone(null)}>✕</button>
          </>
        )}
      </div>
    </div>
  );
}
