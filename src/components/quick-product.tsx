"use client";

import { CodeInput } from "./scan-voice";
import { t } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";
import { safe } from "@/lib/api-client";
import { parseMoney, parseQty } from "@/lib/format";
import { syncCatalog } from "@/lib/product-cache";
import { addCategoryAction, quickCreateProduct, quickProductSetup } from "@/app/(app)/products/actions";
import { DiscountInput, ImagePick, Toggle } from "./product-bits";
import type { PickedProduct } from "./product-picker";

type Field = { key: string; label: string; type: string; options: string[] | null };
type Cat = { id: string; name: string };

// বিক্রি না ছেড়ে নতুন প্রোডাক্ট: দাম, ছাড়, স্টক, ক্যাটাগরি, বাড়তি ঘর আর ছবি এক জায়গায়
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
  const [active, setActive] = useState(true);
  const [disc, setDisc] = useState({ v: "", pct: false });
  const [image, setImage] = useState<string | null>(null);
  const [fields, setFields] = useState<Field[]>([]);
  const [cats, setCats] = useState<Cat[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => {
    first.current?.focus();
    first.current?.select();
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  useEffect(() => {
    safe(quickProductSetup()).then((r) => {
      if (!r.ok) return;
      setFields(r.data.fields);
      setCats(r.data.categories);
    });
  }, []);

  async function newCategory() {
    const n = prompt(t("নতুন ক্যাটাগরির নাম"));
    if (!n) return;
    const r = await safe(addCategoryAction(n));
    if (!r.ok) return setError(r.error);
    setCats((c) => [...c, r.data].sort((a, b) => a.name.localeCompare(b.name)));
    setCategoryId(r.data.id);
  }

  async function submit(form: HTMLFormElement) {
    const fd = new FormData(form);
    const str = (k: string) => String(fd.get(k) ?? "").trim();
    const attributes: Record<string, string> = {};
    for (const f of fields) attributes[f.key] = str(`attr_${f.key}`);
    setBusy(true);
    setError(null);
    const r = await safe(
      quickCreateProduct(
        {
          name: str("name"),
          code: str("code"),
          unit: str("unit"),
          categoryId: categoryId || null,
          salePrice: parseMoney(str("salePrice")),
          purchasePrice: showCost ? parseMoney(str("purchasePrice")) : 0,
          wholesalePrice: str("wholesalePrice") ? parseMoney(str("wholesalePrice")) : null,
          mrp: str("mrp") ? parseMoney(str("mrp")) : null,
          discount: disc.v.trim() ? (disc.pct ? Math.round(parseQty(disc.v) * 100) : parseMoney(disc.v)) : null,
          discountPct: disc.pct,
          openingStock: isService ? 0 : parseQty(str("stock")),
          lowStock: !isService && str("lowStock") ? parseQty(str("lowStock")) : null,
          attributes,
          isService,
          active,
        },
        image,
      ),
    );
    setBusy(false);
    if (!r.ok) return setError(r.error);
    syncCatalog(true);
    if (!r.data.active) {
      // বন্ধ প্রোডাক্ট বিক্রিতে যোগ হয় না
      alert(t("প্রোডাক্টটা বন্ধ অবস্থায় সেভ হয়েছে, তাই বিক্রিতে যোগ হয়নি।"));
      return onClose();
    }
    onDone(r.data);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-900/50 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        className="card flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-b-none shadow-xl sm:rounded-2xl"
        onSubmit={(e) => {
          e.preventDefault();
          submit(e.currentTarget);
        }}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h2 className="text-lg font-semibold">{t("নতুন প্রোডাক্ট")}</h2>
          <button type="button" className="text-slate-400 hover:text-slate-700" onClick={onClose} aria-label={t("বাতিল")}>✕</button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex overflow-hidden rounded-xl border border-slate-300 text-sm">
              <button type="button" className={`px-4 py-1.5 ${!isService ? "bg-brand-600 text-ink-900" : "text-slate-600"}`} onClick={() => setIsService(false)}>{t("প্রোডাক্ট")}</button>
              <button type="button" className={`px-4 py-1.5 ${isService ? "bg-brand-600 text-ink-900" : "text-slate-600"}`} onClick={() => setIsService(true)}>{t("সার্ভিস")}</button>
            </div>
            <Toggle on={active} onChange={setActive} label={t("চালু")} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="label">{t("নাম")} *</span>
              <input ref={first} name="name" className="input" defaultValue={name} required />
            </label>
            <label className="block">
              <span className="label">{t("কোড")}</span>
              <CodeInput placeholder={t("ঐচ্ছিক, যেমন PS-101")} />
            </label>
            <div>
              <span className="label">{t("ক্যাটাগরি")}</span>
              <div className="flex gap-2">
                <select className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                  <option value="">{t("— নেই —")}</option>
                  {cats.map((c) => <option key={c.id} value={c.id}>{t(c.name)}</option>)}
                </select>
                <button type="button" className="btn-secondary px-3" onClick={newCategory} title={t("নতুন ক্যাটাগরি")}>+</button>
              </div>
            </div>
          </div>

          <Section title={t("দাম")}>
            {showCost && (
              <label className="block">
                <span className="label">{t("কেনা দাম")}</span>
                <input name="purchasePrice" className="input" inputMode="decimal" placeholder={t("০")} />
              </label>
            )}
            <label className="block">
              <span className="label">{t("বিক্রি দাম")} *</span>
              <input name="salePrice" className="input" inputMode="decimal" required placeholder={t("০")} />
            </label>
            <div>
              <span className="label">{t("ছাড় (প্রতি পিসে)")}</span>
              <DiscountInput value={disc.v} pct={disc.pct} onChange={(v, pct) => setDisc({ v, pct })} />
            </div>
            <label className="block">
              <span className="label">{t("পাইকারি দাম")}</span>
              <input name="wholesalePrice" className="input" inputMode="decimal" placeholder={t("ঐচ্ছিক")} />
            </label>
            <label className="block">
              <span className="label">{t("MRP (গায়ের দাম)")}</span>
              <input name="mrp" className="input" inputMode="decimal" placeholder={t("ঐচ্ছিক")} />
            </label>
          </Section>

          {!isService && (
            <Section title={t("স্টক")}>
              <label className="block">
                <span className="label">{t("এখনকার স্টক")}</span>
                <input name="stock" className="input" inputMode="decimal" placeholder={t("০")} />
              </label>
              <label className="block">
                <span className="label">{t("একক")}</span>
                <input name="unit" className="input" list="quick-units" defaultValue={t("পিস")} />
                <datalist id="quick-units">{units.map((u) => <option key={u} value={t(u)} />)}</datalist>
              </label>
              <label className="block">
                <span className="label">{t("কম স্টকের সীমা")}</span>
                <input name="lowStock" className="input" inputMode="decimal" placeholder={t("না দিলে সেটিংসের সীমা")} />
              </label>
            </Section>
          )}

          {fields.length > 0 && (
            <Section title={t("বাড়তি তথ্য")}>
              {fields.map((f) => (
                <label key={f.key} className="block">
                  <span className="label">{t(f.label)}</span>
                  {f.type === "select" && f.options?.length ? (
                    <select name={`attr_${f.key}`} className="input" defaultValue="">
                      <option value="">—</option>
                      {f.options.map((o) => <option key={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input name={`attr_${f.key}`} type={f.type === "date" ? "date" : "text"} inputMode={f.type === "number" ? "decimal" : undefined} className="input" />
                  )}
                </label>
              ))}
            </Section>
          )}

          <div>
            <div className="mb-2 border-b border-dashed border-slate-300 pb-1 text-sm font-semibold text-slate-700">{t("ছবি")}</div>
            <ImagePick value={image} onChange={setImage} onError={setError} />
          </div>
        </div>

        <div className="space-y-2 border-t border-slate-200 px-5 py-3">
          {error && <div className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</div>}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>{t("বাতিল")}</button>
            <button className="btn-primary" disabled={busy}>{busy ? t("সেভ হচ্ছে...") : t("সেভ করে যোগ করুন")}</button>
          </div>
        </div>
      </form>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 border-b border-dashed border-slate-300 pb-1 text-sm font-semibold text-slate-700">{title}</div>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </div>
  );
}
