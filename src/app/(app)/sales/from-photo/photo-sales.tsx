"use client";

import { FileDrop } from "@/components/file-drop";
import { t } from "@/lib/i18n";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { getJson, postJson, uuid } from "@/lib/api-client";
import { moneyInput, parseMoney, parseQty, qtyText, tk, toBn, todayDhaka } from "@/lib/format";
import { ProductPicker, type PickedProduct } from "@/components/product-picker";
import { cachedProduct } from "@/lib/product-cache";
import { QuickProduct } from "@/components/quick-product";
import type { Candidate, PhotoLine } from "@/server/photo-sales";
import { saveAliasesAction } from "./actions";
import { DateInput } from "@/components/date-input";

type Row = {
  key: string;
  text: string;
  en: string;
  raw?: string; // খাতায় যেভাবে লেখা (চিহ্নসহ)
  include: boolean;
  qty: string;
  amount: string;
  candidates: Candidate[];
  product: Candidate | null;
  searching: boolean;
  via: PhotoLine["via"];
  touched: boolean; // মালিক নিজে বদলেছে
};

// কাছাকাছি কয়েকটা প্রায় সমান মিললে আগে থেকে বাছি না, মালিক বেছে দেবে
function firstPick(l: PhotoLine): Candidate | null {
  const [a, b] = l.candidates;
  if (!a) return null;
  if (l.via === "alias" || l.via === "ai") return a;
  if ((a.score ?? 0) < 0.75) return null;
  if (b && (a.score ?? 0) - (b.score ?? 0) < 0.04) return null;
  return a;
}

function MatchBadge({ r }: { r: Row }) {
  if (!r.product) return <span className="badge bg-amber-50 text-amber-800">{r.candidates.length ? t("কয়েকটা মেলে, বেছে দিন") : t("মেলেনি, প্রোডাক্ট বাছুন")}</span>;
  if (r.touched) return <span className="badge bg-slate-100 text-slate-600">{t("আপনি বেছেছেন")}</span>;
  if (r.via === "alias") return <span className="badge bg-brand-50 text-brand-700">{t("আগে আপনি এভাবে মিলিয়েছিলেন")}</span>;
  const sc = r.product.score ?? 0;
  const label = r.via === "ai" ? t("AI বেছেছে") : sc >= 0.85 ? t("ভালো মিল") : t("মিল কম, দেখে নিন");
  const tone = r.via === "ai" || sc >= 0.85 ? "bg-brand-50 text-brand-700" : "bg-amber-50 text-amber-800";
  return <span className={`badge ${tone}`}>{label}{sc ? ` · ${toBn(Math.round(sc * 100))}%` : ""}</span>;
}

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

export function PhotoSales({ saleKey, canAddProduct, canBackdate, units, kind = "sale" }: { saleKey: string; canAddProduct: boolean; canBackdate: boolean; units: string[]; kind?: "sale" | "purchase" }) {
  const buy = kind === "purchase";
  const router = useRouter();
  const [previews, setPreviews] = useState<string[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [waited, setWaited] = useState(0); // AI কত সেকেন্ড ধরে পড়ছে
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [date, setDate] = useState(todayDhaka());
  const [quickFor, setQuickFor] = useState<number | null>(null);

  // একই পাতার কয়েকটা ছবি: আগের লাইন থাকলে নতুন ছবির লাইন নিচে যোগ হয় (উপরে-নিচে ক্রম ঠিক রেখে)।
  // আগের ছবির শেষ লাইনগুলো সার্ভারে যায়, যাতে আবার আসা লাইন বাদ যায় আর উপরের "〃" ঠিক খোলে।
  async function readOne(file: File, existing: Row[]): Promise<Row[] | null> {
    const s = await shrink(file);
    setPreviews((p) => [...p, s.url]);
    const prev = existing.slice(-6).map((r) => ({ text: r.text, amount: parseMoney(r.amount) }));
    // পড়া সার্ভারের পেছনে চলে: আগে কাজের নম্বর, তারপর কয়েক সেকেন্ড পর পর খোঁজ (সব মিলিয়ে ৩ মিনিট পর্যন্ত)
    const start = await postJson<{ job: string }>("/api/photo-sales", { image: s.data, mime: s.mime, prev, kind }, 60_000);
    if (!start.ok) {
      setError(t(start.error));
      return null;
    }
    type Done = { date: string | null; lines: PhotoLine[] };
    let r: { ok: true; data: Done } | null = null;
    let misses = 0;
    const until = Date.now() + 180_000;
    while (Date.now() < until) {
      await new Promise((res) => setTimeout(res, 2500));
      const st = await getJson<{ status: "working"; seconds: number } | { status: "done"; result: Done } | { status: "error"; error: string } | { status: "missing" }>(`/api/photo-sales?job=${encodeURIComponent(start.data.job)}`);
      if (!st.ok) {
        // নেট একটু কাটলে আবার খোঁজ, বারবার না পেলে থামা
        if (st.network && ++misses < 6) continue;
        setError(t(st.error));
        return null;
      }
      misses = 0;
      if (st.data.status === "working") {
        setWaited(st.data.seconds);
        continue;
      }
      if (st.data.status === "done") {
        r = { ok: true, data: st.data.result };
        break;
      }
      setError(st.data.status === "error" ? t(st.data.error) : t("ছবি পড়ার কাজটা হারিয়ে গেছে (সার্ভার নতুন করে চালু হয়েছে), আবার ছবি দিন"));
      return null;
    }
    if (!r) {
      setError(t("AI অনেকক্ষণ ধরে উত্তর দিচ্ছে না, একটু পরে আবার চেষ্টা করুন"));
      return null;
    }
    if (r.data.date && !existing.length) setDate(r.data.date);
    if (existing.length && !r.data.lines.length) setNote(t("এই ছবিতে নতুন লাইন পাওয়া যায়নি (আগের ছবির লাইনই আবার এসেছে)"));
    return r.data.lines.map((l) => ({
        key: uuid(),
        text: l.text,
        en: l.en,
        raw: l.raw,
        include: true,
        qty: String(l.qty),
        amount: moneyInput(l.amount),
        candidates: l.candidates,
        product: firstPick(l),
        searching: false,
        via: l.via,
        touched: false,
      }));
  }

  async function pickFiles(files: File[]) {
    if (!files.length) return;
    setError(null);
    setNote(null);
    setWaited(0);
    setBusy(true);
    let cur = rows ?? [];
    try {
      for (const f of files) {
        const added = await readOne(f, cur);
        if (!added) break;
        cur = [...cur, ...added];
        // মালিক এর মধ্যে আগের লাইন বদলালে সেটা রেখে নিচে যোগ
        setRows((rs) => [...(rs ?? []), ...added]);
      }
    } catch {
      setError(t("ছবিটা খোলা যায়নি, আরেকবার চেষ্টা করুন"));
    } finally {
      setBusy(false);
    }
  }

  function startOver() {
    setRows(null);
    setPreviews([]);
    setError(null);
    setNote(null);
  }

  // মালিক বাছলেই মনে রাখা, পরের ছবিতে এই লেখা নিজে মিলবে (বিক্রিতে নিলে আবারও সেভ হয়)
  const learn = (text: string, productId: string | undefined) => {
    if (productId) saveAliasesAction([{ text, productId }]).catch(() => {});
  };
  const setRow = (i: number, patch: Partial<Row>) => setRows((rs) => rs!.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const chosen = (rows ?? []).filter((r) => r.include && r.product && parseQty(r.qty) > 0);
  const missing = (rows ?? []).filter((r) => r.include && !r.product).length;
  const total = chosen.reduce((s, r) => s + parseMoney(r.amount), 0);

  async function toSale() {
    // মালিক যা মিলিয়েছে সেটা মনে রাখা (না হলেও বিক্রিতে নেওয়া আটকায় না)
    try {
      await Promise.race([saveAliasesAction(chosen.map((r) => ({ text: r.text, productId: r.product!.id }))), new Promise((res) => setTimeout(res, 4000))]);
    } catch {
      /* পরেরবার আবার চেষ্টা */
    }
    try {
      const old = localStorage.getItem(saleKey);
      if (old && JSON.parse(old)?.lines?.length && !window.confirm(buy ? t("কেনার পাতায় একটা অসম্পূর্ণ কেনা আছে। সেটা মুছে এগুলো বসাবেন?") : t("বিক্রির পাতায় একটা অসম্পূর্ণ বিক্রি আছে। সেটা মুছে এগুলো বসাবেন?"))) return;
      // একই প্রোডাক্ট কয়েকবার থাকলে এক লাইনে যোগ করি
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
      const draft = buy
        ? {
            // কেনার পাতার ড্রাফট: ছবির টাকা = কেনা দামের মোট, বিক্রি দাম প্রোডাক্টের এখনকারটা
            v: 1,
            clientKey: uuid(),
            date,
            dateTouched: date !== todayDhaka(),
            party: null,
            supplierBillNo: "",
            lines: [...byId.values()].map(({ c, qty, amount }) => ({
              uid: uuid().slice(0, 8),
              productId: c.id,
              name: c.name,
              code: c.code,
              unit: c.unit,
              stock: c.stock,
              qty: qtyText(qty, false),
              price: moneyInput(amount > 0 ? Math.round(amount / qty) : cachedProduct(c.id)?.purchasePrice ?? 0),
              salePrice: moneyInput(c.salePrice),
              oldSale: c.salePrice,
            })),
            discount: "",
            payments: [{ method: "cash", amount: "" }],
            credit: false,
            note: t("খাতার ছবি থেকে"),
          }
        : {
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
          };
      localStorage.setItem(saleKey, JSON.stringify(draft));
    } catch {
      return setError(t("এই ব্রাউজারে ড্রাফট রাখা গেল না"));
    }
    router.push(buy ? "/purchases/new" : "/sales/new");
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
            setRow(quickFor, { product: c, candidates: [c, ...rows[quickFor].candidates], include: true, touched: true });
            learn(rows[quickFor].text, c.id);
            setQuickFor(null);
          }}
        />
      )}

      <div className="card space-y-3 p-4">
        <FileDrop
          accept="image/*"
          capture="environment"
          compact={!!rows}
          busy={busy}
          multiple
          title={rows ? t("একই পাতার পরের অংশের ছবি দিন (নিচে যোগ হবে)") : t("খাতার পাতার ছবি এখানে টেনে আনুন")}
          hint={rows ? t("উপরে থেকে নিচে ক্রমে দিন। আগের ছবির শেষ লাইন আবার এলে বাদ যাবে।") : t("পাতা সোজা করে, আলোতে, পুরোটা ফ্রেমে রেখে তুলুন। JPG বা PNG। একসাথে কয়েকটা ছবিও বাছা যায়, উপরের অংশ আগে।")}
          onFile={(f) => pickFiles([f])}
          onFiles={(fs) => pickFiles(fs)}
        />
        {rows && !busy && (
          <button type="button" className="text-xs text-slate-500 underline" onClick={startOver}>
            {t("সব মুছে নতুন পাতা শুরু করুন")}
          </button>
        )}
        <p className="text-xs text-slate-500">{buy ? t("ছবিটা পড়তে Google-এর Gemini AI-তে যায়। হাতের লেখা ভুল পড়তে পারে, তাই নিচে মিলিয়ে নিয়ে তবেই কেনায় নিন।") : t("ছবিটা পড়তে Google-এর Gemini AI-তে যায়। হাতের লেখা ভুল পড়তে পারে, তাই নিচে মিলিয়ে নিয়ে তবেই বিক্রিতে নিন।")}</p>
        <p className="text-xs text-slate-500">{t("আপনি কোনো লাইনে প্রোডাক্ট বাছলে সেটা মনে থাকে: পরের ছবিতে একই লেখা নিজে মিলবে, আর AI-কেও আপনার লেখার ধরন জানানো হয়।")}</p>
        <p className="text-xs text-slate-500">{t("লাইনে \"২টা\" বা \"2 pcs\" লেখা থাকলে পরিমাণ ২ ধরা হয়, কিছু লেখা না থাকলে ১। ডানের টাকা পুরো লাইনের মোট, তাই প্রতিটার দাম = মোট ÷ পরিমাণ।")}</p>
        {busy && (
          <p className="text-sm text-slate-600">
            {t("AI ছবিটা পড়ছে, সাধারণত আধা মিনিট থেকে দেড় মিনিট লাগে...")}
            {waited > 0 && <> ({t("{0} সেকেন্ড", toBn(waited))})</>}
          </p>
        )}
        {error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
        {note && <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800">{note}</p>}
      </div>

      {rows && (
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <div className="card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-3">
              <div className="font-semibold">{t("{0}টা লাইন পাওয়া গেছে", toBn(rows.length))}</div>
              {canBackdate && (
                <label className="flex items-center gap-2 text-sm">
                  <span className="text-slate-600">{t("তারিখ")}</span>
                  <DateInput className="w-auto py-1" value={date} max={todayDhaka()} onChange={setDate} />
                </label>
              )}
            </div>
            <div className="divide-y divide-slate-100">
              {rows.map((r, i) => (
                <div key={r.key} className={`grid gap-2 p-3 sm:grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1.3fr)_4.5rem_6rem_6.5rem] sm:items-start ${r.include ? "" : "opacity-50"}`}>
                  <input type="checkbox" className="mt-2" checked={r.include} onChange={(e) => setRow(i, { include: e.target.checked })} aria-label={t("এই লাইন নিন")} />
                  <div className="min-w-0 pt-1">
                    <div className="font-medium">{r.text}</div>
                    {r.raw && <div className="text-xs text-slate-500">{t("খাতায়:")} {r.raw}</div>}
                    {r.en && r.en !== r.text && <div className="text-xs text-slate-500">{r.en}</div>}
                  </div>
                  <div className="min-w-0 space-y-1">
                    {r.searching ? (
                      <div className="flex gap-1.5">
                        <div className="min-w-0 flex-1">
                          <ProductPicker
                            autoFocus
                            onPick={(p) => {
                              const c = fromCandidate(p);
                              // খুঁজে পাওয়া প্রোডাক্ট তালিকায় না থাকলে যোগ, নাহলে বাছাইয়ের ঘরে দেখায় না
                              setRow(i, { product: c, candidates: r.candidates.some((x) => x.id === c.id) ? r.candidates : [c, ...r.candidates], searching: false, touched: true });
                              learn(r.text, c.id);
                            }}
                            placeholder={t("প্রোডাক্ট খুঁজুন...")}
                            className="input"
                          />
                        </div>
                        <button type="button" className="btn-secondary shrink-0 px-3" onClick={() => setRow(i, { searching: false })}>{t("বাতিল")}</button>
                      </div>
                    ) : (
                      <select
                        className={`input ${r.product ? "" : "border-amber-400 bg-amber-50"}`}
                        value={r.product?.id ?? ""}
                        onChange={(e) => {
                          if (e.target.value === "__search") return setRow(i, { searching: true });
                          if (e.target.value === "__new") return setQuickFor(i);
                          const c = r.candidates.find((x) => x.id === e.target.value) ?? null;
                          setRow(i, { product: c, touched: true });
                          learn(r.text, c?.id);
                        }}
                      >
                        <option value="">{t("— প্রোডাক্ট বাছুন —")}</option>
                        {r.candidates.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}{c.code ? ` (${c.code})` : ""}{c.score ? ` · ${toBn(Math.round(c.score * 100))}%` : ""}</option>
                        ))}
                        <option value="__search">{t("🔍 অন্য প্রোডাক্ট খুঁজুন")}</option>
                        {canAddProduct && <option value="__new">{t("+ নতুন প্রোডাক্ট বানান")}</option>}
                      </select>
                    )}
                    <MatchBadge r={r} />
                    {r.product && !r.product.isService && <div className="text-xs text-slate-500">{t("স্টক")} {qtyText(r.product.stock)} {t(r.product.unit)} · {t("দাম")} {tk(r.product.salePrice)}</div>}
                  </div>
                  <label className="text-xs text-slate-500">
                    <span className="sm:hidden">{t("পরিমাণ")}</span>
                    <input className="input h-9 text-center" inputMode="decimal" value={r.qty} onChange={(e) => setRow(i, { qty: e.target.value })} aria-label={t("পরিমাণ")} />
                  </label>
                  <label className="text-xs text-slate-500">
                    <span className="sm:hidden">{t("প্রতিটার দাম")}</span>
                    <input
                      className="input h-9 text-right"
                      inputMode="decimal"
                      value={(() => {
                        const q = parseQty(r.qty);
                        return q > 0 ? moneyInput(Math.round(parseMoney(r.amount) / q)) : "";
                      })()}
                      onChange={(e) => {
                        const q = parseQty(r.qty);
                        if (q > 0) setRow(i, { amount: moneyInput(Math.round(parseMoney(e.target.value) * q)) });
                      }}
                      aria-label={t("প্রতিটার দাম")}
                    />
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
            {previews.map((src, i) => (
              <img key={i} src={src} alt={t("খাতার ছবি")} className="card max-h-96 w-full object-contain p-1" />
            ))}
            <div className="card space-y-2 p-4">
              <div className="flex justify-between"><span className="text-slate-600">{t("নেওয়া লাইন")}</span><span>{toBn(chosen.length)}</span></div>
              <div className="flex justify-between text-lg font-bold"><span>{t("মোট")}</span><span>{tk(total)}</span></div>
              {missing > 0 && <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800">{t("{0}টা লাইনে প্রোডাক্ট বাছা হয়নি, সেগুলো বাদ যাবে।", toBn(missing))}</p>}
              <button className="btn-primary w-full py-3" disabled={!chosen.length} onClick={toSale}>{buy ? t("কেনার পাতায় নিন") : t("বিক্রির পাতায় নিন")}</button>
              <p className="text-xs text-slate-500">{buy ? t("কেনার পাতায় সাপ্লায়ার বেছে সব আবার দেখে সেভ করবেন। সেভ না করা পর্যন্ত স্টক বা হিসাবে কিছু বদলাবে না।") : t("বিক্রির পাতায় সব আবার দেখে সেভ করবেন। সেভ না করা পর্যন্ত স্টক বা হিসাবে কিছু বদলাবে না।")}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
