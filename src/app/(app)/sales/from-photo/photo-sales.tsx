"use client";

import { t } from "@/lib/i18n";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { postJson, uuid } from "@/lib/api-client";
import { moneyInput, parseMoney, parseQty, qtyText, tk, toBn, todayDhaka } from "@/lib/format";
import { ProductPicker, type PickedProduct } from "@/components/product-picker";
import { QuickProduct } from "@/components/quick-product";
import type { Candidate, PhotoLine } from "@/server/photo-sales";

type Row = {
  key: string;
  text: string;
  en: string;
  include: boolean;
  qty: string;
  amount: string;
  candidates: Candidate[];
  product: Candidate | null;
  searching: boolean;
};

// ছবি ব্রাউজারেই ছোট করা হয় (নেট খরচ আর সময় কম)
async function shrink(file: File): Promise<{ data: string; mime: string; url: string }> {
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = url;
  });
  const max = 1800;
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const dataUrl = c.toDataURL("image/jpeg", 0.85);
  return { data: dataUrl.split(",")[1], mime: "image/jpeg", url };
}

function fromCandidate(c: Candidate | PickedProduct): Candidate {
  return { id: c.id, name: c.name, code: c.code, unit: c.unit, salePrice: c.salePrice, wholesalePrice: c.wholesalePrice ?? null, stock: c.stock, isService: c.isService };
}

export function PhotoSales({ saleKey, canAddProduct, canBackdate, units }: { saleKey: string; canAddProduct: boolean; canBackdate: boolean; units: string[] }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [date, setDate] = useState(todayDhaka());
  const [quickFor, setQuickFor] = useState<number | null>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    setRows(null);
    setBusy(true);
    try {
      const s = await shrink(file);
      setPreview(s.url);
      const r = await postJson<{ date: string | null; lines: PhotoLine[] }>("/api/photo-sales", { image: s.data, mime: s.mime }, 90_000);
      if (!r.ok) return setError(r.error);
      if (r.data.date) setDate(r.data.date);
      setRows(
        r.data.lines.map((l) => ({
          key: uuid(),
          text: l.text,
          en: l.en,
          include: true,
          qty: String(l.qty),
          amount: moneyInput(l.amount),
          candidates: l.candidates,
          product: l.candidates[0] ?? null,
          searching: false,
        })),
      );
    } catch {
      setError(t("ছবিটা খোলা যায়নি, আরেকবার চেষ্টা করুন"));
    } finally {
      setBusy(false);
    }
  }

  const setRow = (i: number, patch: Partial<Row>) => setRows((rs) => rs!.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const chosen = (rows ?? []).filter((r) => r.include && r.product && parseQty(r.qty) > 0);
  const missing = (rows ?? []).filter((r) => r.include && !r.product).length;
  const total = chosen.reduce((s, r) => s + parseMoney(r.amount), 0);

  function toSale() {
    try {
      const old = localStorage.getItem(saleKey);
      if (old && JSON.parse(old)?.lines?.length && !window.confirm(t("বিক্রির পাতায় একটা অসম্পূর্ণ বিক্রি আছে। সেটা মুছে এগুলো বসাবেন?"))) return;
      // একই প্রোডাক্ট কয়েকবার থাকলে আলাদা লাইনই থাকে না, তাই এক লাইনে যোগ করি
      const byId = new Map<string, { c: Candidate; qty: number; amount: number }>();
      for (const r of chosen) {
        const q = parseQty(r.qty);
        const a = parseMoney(r.amount);
        const cur = byId.get(r.product!.id);
        if (cur) {
          cur.qty += q;
          cur.amount += a;
        } else byId.set(r.product!.id, { c: r.product!, qty: q, amount: a });
      }
      localStorage.setItem(
        saleKey,
        JSON.stringify({
          v: 1,
          clientKey: uuid(),
          date: canBackdate ? date : todayDhaka(),
          lines: [...byId.values()].map(({ c, qty, amount }) => {
            const unit = Math.round(amount / qty);
            return {
              productId: c.id,
              name: c.name,
              code: c.code,
              unit: c.unit,
              stock: c.stock,
              isService: c.isService,
              qty: qtyText(qty, false),
              price: moneyInput(unit),
              discount: amount - Math.round(unit * qty) < 0 ? moneyInput(Math.round(unit * qty) - amount) : "",
              retail: c.salePrice,
              wholesale: c.wholesalePrice,
            };
          }),
          party: null,
          customerName: "",
          discount: "",
          discountPct: false,
          delivery: "",
          payments: [{ method: "cash", amount: "" }],
          paidTouched: false,
          note: t("খাতার ছবি থেকে"),
          updatedAt: Date.now(),
        }),
      );
    } catch {
      return setError(t("এই ব্রাউজারে ড্রাফট রাখা গেল না"));
    }
    router.push("/sales/new");
  }

  return (
    <div className="space-y-4">
      {quickFor !== null && rows && (
        <QuickProduct
          name={rows[quickFor].text}
          units={units}
          showCost={canBackdate}
          onClose={() => setQuickFor(null)}
          onDone={(p) => {
            const c = fromCandidate(p);
            setRow(quickFor, { product: c, candidates: [c, ...rows[quickFor].candidates], include: true });
            setQuickFor(null);
          }}
        />
      )}

      <div className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn-primary" disabled={busy} onClick={() => fileRef.current?.click()}>
            {busy ? t("ছবি পড়া হচ্ছে...") : rows ? t("📷 আরেকটা ছবি") : t("📷 খাতার ছবি তুলুন বা বাছুন")}
          </button>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
          <span className="text-xs text-slate-500">{t("পাতা সোজা করে, আলোতে, পুরোটা ফ্রেমে রেখে তুলুন।")}</span>
        </div>
        <p className="text-xs text-slate-500">{t("ছবিটা পড়তে Google-এর Gemini AI-তে যায়। হাতের লেখা ভুল পড়তে পারে, তাই নিচে মিলিয়ে নিয়ে তবেই বিক্রিতে নিন।")}</p>
        {busy && <p className="text-sm text-slate-600">{t("AI ছবিটা পড়ছে, ১৫-৩০ সেকেন্ড লাগতে পারে...")}</p>}
        {error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      </div>

      {rows && (
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <div className="card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-3">
              <div className="font-semibold">{t("{0}টা লাইন পাওয়া গেছে", toBn(rows.length))}</div>
              {canBackdate && (
                <label className="flex items-center gap-2 text-sm">
                  <span className="text-slate-600">{t("তারিখ")}</span>
                  <input type="date" className="input w-auto py-1" value={date} max={todayDhaka()} onChange={(e) => setDate(e.target.value)} />
                </label>
              )}
            </div>
            <div className="divide-y divide-slate-100">
              {rows.map((r, i) => (
                <div key={r.key} className={`grid gap-2 p-3 sm:grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1.3fr)_5rem_7rem] sm:items-start ${r.include ? "" : "opacity-50"}`}>
                  <input type="checkbox" className="mt-2" checked={r.include} onChange={(e) => setRow(i, { include: e.target.checked })} aria-label={t("এই লাইন নিন")} />
                  <div className="min-w-0 pt-1">
                    <div className="font-medium">{r.text}</div>
                    {r.en && r.en !== r.text && <div className="text-xs text-slate-500">{r.en}</div>}
                  </div>
                  <div className="min-w-0 space-y-1">
                    {r.searching ? (
                      <ProductPicker autoFocus onPick={(p) => setRow(i, { product: fromCandidate(p), searching: false })} placeholder={t("প্রোডাক্ট খুঁজুন...")} className="input" />
                    ) : (
                      <select
                        className={`input ${r.product ? "" : "border-amber-400 bg-amber-50"}`}
                        value={r.product?.id ?? ""}
                        onChange={(e) => {
                          if (e.target.value === "__search") return setRow(i, { searching: true });
                          if (e.target.value === "__new") return setQuickFor(i);
                          setRow(i, { product: r.candidates.find((c) => c.id === e.target.value) ?? null });
                        }}
                      >
                        <option value="">{t("— প্রোডাক্ট বাছুন —")}</option>
                        {r.candidates.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}{c.code ? ` (${c.code})` : ""}</option>
                        ))}
                        <option value="__search">{t("🔍 অন্য প্রোডাক্ট খুঁজুন")}</option>
                        {canAddProduct && <option value="__new">{t("+ নতুন প্রোডাক্ট বানান")}</option>}
                      </select>
                    )}
                    {r.product && !r.product.isService && <div className="text-xs text-slate-500">{t("স্টক")} {qtyText(r.product.stock)} {t(r.product.unit)} · {t("দাম")} {tk(r.product.salePrice)}</div>}
                  </div>
                  <label className="text-xs text-slate-500">
                    <span className="sm:hidden">{t("পরিমাণ")}</span>
                    <input className="input h-9 text-center" inputMode="decimal" value={r.qty} onChange={(e) => setRow(i, { qty: e.target.value })} aria-label={t("পরিমাণ")} />
                  </label>
                  <label className="text-xs text-slate-500">
                    <span className="sm:hidden">{t("মোট টাকা")}</span>
                    <input className="input h-9 text-right" inputMode="decimal" value={r.amount} onChange={(e) => setRow(i, { amount: e.target.value })} aria-label={t("মোট টাকা")} />
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3 lg:sticky lg:top-4 lg:self-start">
            {preview && <img src={preview} alt={t("খাতার ছবি")} className="card max-h-96 w-full object-contain p-1" />}
            <div className="card space-y-2 p-4">
              <div className="flex justify-between"><span className="text-slate-600">{t("নেওয়া লাইন")}</span><span>{toBn(chosen.length)}</span></div>
              <div className="flex justify-between text-lg font-bold"><span>{t("মোট")}</span><span>{tk(total)}</span></div>
              {missing > 0 && <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800">{t("{0}টা লাইনে প্রোডাক্ট বাছা হয়নি, সেগুলো বাদ যাবে।", toBn(missing))}</p>}
              <button className="btn-primary w-full py-3" disabled={!chosen.length} onClick={toSale}>{t("বিক্রির পাতায় নিন")}</button>
              <p className="text-xs text-slate-500">{t("বিক্রির পাতায় সব আবার দেখে সেভ করবেন। সেভ না করা পর্যন্ত স্টক বা হিসাবে কিছু বদলাবে না।")}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
