"use client";

import { ImagePlus } from "lucide-react";
import { t } from "@/lib/i18n";
import { useRef, useState } from "react";
import { moneyInput } from "@/lib/format";
import { ASPECTS, ImageCropper, cropToDataUrl } from "./image-cropper";

// প্রতি পিসে ছাড়: টাকায় বা শতাংশে
export function DiscountInput({ value, pct, onChange }: { value: string; pct: boolean; onChange: (v: string, pct: boolean) => void }) {
  return (
    <div className="flex">
      <input className="input rounded-r-none" inputMode="decimal" placeholder={t("০")} value={value} onChange={(e) => onChange(e.target.value, pct)} />
      <div className="flex shrink-0 overflow-hidden rounded-r-xl border border-l-0 border-slate-300 text-sm">
        <button type="button" className={`px-3 ${!pct ? "bg-brand-600 text-ink-900" : "bg-(--nx-surface) text-slate-600"}`} onClick={() => onChange(value, false)}>{t("৳")}</button>
        <button type="button" className={`px-3 ${pct ? "bg-brand-600 text-ink-900" : "bg-(--nx-surface) text-slate-600"}`} onClick={() => onChange(value, true)}>%</button>
      </div>
    </div>
  );
}

// প্রোডাক্টে রাখা ছাড় ফর্মের ঘরের লেখায়
export function discountText(discount: number | null | undefined, pct: boolean | undefined): string {
  if (!discount) return "";
  return pct ? String(discount / 100) : moneyInput(discount);
}

// ছবি বাছাই, ব্রাউজারে ছোট করে data URL
export function ImagePick({ value, onChange, onError }: { value: string | null; onChange: (v: string | null) => void; onError: (e: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [cut, setCut] = useState<string | null>(null);
  function take(f: File) {
    if (!f.type.startsWith("image/")) return onError(t("শুধু ছবি (JPG/PNG) দেওয়া যায়"));
    setCut(URL.createObjectURL(f));
  }
  function closeCut() {
    if (cut?.startsWith("blob:")) URL.revokeObjectURL(cut);
    setCut(null);
  }
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        className="flex h-20 w-20 shrink-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-xs text-slate-500 hover:border-brand-500 hover:bg-brand-50/40"
        onClick={() => ref.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f) take(f);
        }}
      >
        {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : busy ? "..." : <><ImagePlus className="h-6 w-6 text-brand-700" aria-hidden />{t("+ ছবি")}</>}
      </button>
      <div className="space-y-1 text-xs text-slate-500">
        <div>{t("ছবি টেনে আনুন বা চাপ দিয়ে বাছুন। ঐচ্ছিক, ফোনে ছোট করে রাখা হয়।")}</div>
        {value && (
          <span className="flex gap-3">
            <button type="button" className="text-brand-700 underline" onClick={() => setCut(value)}>{t("কেটে বসান")}</button>
            <button type="button" className="text-red-600 underline" onClick={() => onChange(null)}>{t("ছবি সরান")}</button>
          </span>
        )}
      </div>
      {cut && (
        <ImageCropper
          src={cut}
          title={t("প্রোডাক্টের ছবি কেটে বসান")}
          aspects={[ASPECTS.square, ASPECTS.image]}
          onCancel={closeCut}
          onDone={(box, img) => {
            setBusy(true);
            try {
              onChange(cropToDataUrl(img, box, 600));
            } catch {
              onError(t("ছবিটা খোলা যায়নি, আরেকবার চেষ্টা করুন"));
            } finally {
              setBusy(false);
              closeCut();
            }
          }}
        />
      )}
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) take(f);
        }}
      />
    </div>
  );
}

// একটা সুইচ (চালু/বন্ধ)
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="flex items-center gap-2 text-sm text-slate-600" onClick={() => onChange(!on)}>
      <span>{label}</span>
      <span className={`relative h-6 w-11 rounded-full transition ${on ? "bg-brand-600" : "bg-slate-300"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${on ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}
