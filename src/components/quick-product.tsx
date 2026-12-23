"use client";

import { t } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";
import { safe } from "@/lib/api-client";
import { parseMoney, parseQty } from "@/lib/format";
import { syncCatalog } from "@/lib/product-cache";
import { quickCreateProduct } from "@/app/(app)/products/actions";
import type { PickedProduct } from "./product-picker";

// বিক্রি না ছেড়ে নতুন প্রোডাক্ট: শুধু দরকারি ঘর, বাকিটা পরে প্রোডাক্টের পাতায়
export function QuickProduct({ name, units, showCost, onDone, onClose }: {
  name: string;
  units: string[];
  showCost: boolean;
  onDone: (p: PickedProduct) => void;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [isService, setIsService] = useState(false);
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => {
    first.current?.focus();
    first.current?.select();
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  async function submit(form: HTMLFormElement) {
    const fd = new FormData(form);
    setBusy(true);
    setError(null);
    const r = await safe(
      quickCreateProduct({
        name: String(fd.get("name") ?? ""),
        code: String(fd.get("code") ?? ""),
        unit: String(fd.get("unit") ?? ""),
        salePrice: parseMoney(String(fd.get("salePrice") ?? "")),
        purchasePrice: showCost ? parseMoney(String(fd.get("purchasePrice") ?? "")) : 0,
        openingStock: isService ? 0 : parseQty(String(fd.get("stock") ?? "")),
        isService,
      }),
    );
    setBusy(false);
    if (!r.ok) return setError(r.error);
    syncCatalog(true);
    onDone(r.data);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-900/50 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        className="card w-full max-w-lg space-y-3 rounded-b-none p-5 shadow-xl sm:rounded-2xl"
        onSubmit={(e) => {
          e.preventDefault();
          submit(e.currentTarget);
        }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t("নতুন প্রোডাক্ট")}</h2>
          <button type="button" className="text-slate-400 hover:text-slate-700" onClick={onClose} aria-label={t("বাতিল")}>✕</button>
        </div>
        <label className="block">
          <span className="label">{t("নাম")} *</span>
          <input ref={first} name="name" className="input" defaultValue={name} required />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="label">{t("কোড")}</span>
            <input name="code" className="input" placeholder={t("ঐচ্ছিক")} />
          </label>
          <label className="block">
            <span className="label">{t("একক")}</span>
            <input name="unit" className="input" list="quick-units" defaultValue={t("পিস")} />
            <datalist id="quick-units">{units.map((u) => <option key={u} value={t(u)} />)}</datalist>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="label">{t("বিক্রি দাম")} *</span>
            <input name="salePrice" className="input" inputMode="decimal" required placeholder={t("০")} />
          </label>
          {showCost && (
            <label className="block">
              <span className="label">{t("কেনা দাম")}</span>
              <input name="purchasePrice" className="input" inputMode="decimal" placeholder={t("০")} />
            </label>
          )}
          {!isService && (
            <label className="block">
              <span className="label">{t("এখনকার স্টক")}</span>
              <input name="stock" className="input" inputMode="decimal" placeholder={t("০")} />
            </label>
          )}
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={isService} onChange={(e) => setIsService(e.target.checked)} />
          {t("এটা সার্ভিস (স্টক লাগে না)")}
        </label>
        <p className="text-xs text-slate-500">{t("ক্যাটাগরি আর বাড়তি ঘর পরে প্রোডাক্টের পাতা থেকে দেওয়া যাবে।")}</p>
        {error && <div className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</div>}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>{t("বাতিল")}</button>
          <button className="btn-primary" disabled={busy}>{busy ? t("সেভ হচ্ছে...") : t("সেভ করে যোগ করুন")}</button>
        </div>
      </form>
    </div>
  );
}
