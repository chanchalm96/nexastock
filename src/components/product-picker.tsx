"use client";

import { t as tr } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";
import { qtyText, tk, toBn } from "@/lib/format";
import { catalogReady, onCatalogChange, searchCatalog, syncCatalog } from "@/lib/product-cache";
import { SEARCH_LIMIT } from "@/lib/search-text";
import { ScanButton, VoiceButton } from "./scan-voice";

export type PickedProduct = {
  id: string;
  name: string;
  code: string | null;
  unit: string;
  salePrice: number;
  wholesalePrice?: number | null;
  mrp?: number | null;
  discount?: number | null;
  discountPct?: boolean;
  purchasePrice?: number;
  stock: number;
  isService: boolean;
  info: string;
};

// নাম/কোড/বাড়তি ঘর লিখলে নিচে ফলাফল; ↑↓ দিয়ে বাছাই, Enter দিয়ে যোগ
export function ProductPicker({ onPick, onCreate, placeholder = tr("প্রোডাক্টের নাম, কোড বা মডেল লিখুন..."), showCost = false, autoFocus = true, className = "input py-3 text-lg", tools = false }: {
  onPick: (p: PickedProduct) => void;
  // দিলে তালিকার মাথায় "+ নতুন প্রোডাক্ট" (লেখা নামটা সাথে যায়)
  onCreate?: (name: string) => void;
  placeholder?: string;
  showCost?: boolean;
  autoFocus?: boolean;
  className?: string;
  tools?: boolean; // বারকোড আর বলে খোঁজার বোতাম
}) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<PickedProduct[]>([]);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const ctrl = useRef<AbortController | null>(null);

  // ব্রাউজারে রাখা তালিকা আনা ও পেছনে মাঝে মাঝে মেলানো
  const [ver, setVer] = useState(0);
  useEffect(() => {
    const off = onCatalogChange(() => setVer((v) => v + 1));
    syncCatalog();
    const timer = setInterval(() => syncCatalog(), 2 * 60 * 1000);
    const onFocus = () => syncCatalog();
    window.addEventListener("focus", onFocus);
    return () => {
      off();
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  useEffect(() => {
    if (!q.trim()) {
      setItems([]);
      setLoading(false);
      return;
    }
    // তালিকা রাখা থাকলে সাথে সাথে ফলাফল, নেট লাগে না
    const local = catalogReady() ? searchCatalog(q) : null;
    if (local) {
      setItems(local);
      setActive(0);
      setOpen(true);
      // অন্য ফোনে এইমাত্র যোগ করা প্রোডাক্ট হলে তালিকায় না-ও থাকতে পারে, তখন সার্ভারেও খোঁজো
      if (local.length) {
        setLoading(false);
        return;
      }
    }
    const t = setTimeout(async () => {
      ctrl.current?.abort();
      const c = new AbortController();
      ctrl.current = c;
      setLoading(true);
      try {
        const r = await fetch(`/api/products/search?q=${encodeURIComponent(q)}`, { signal: c.signal });
        if (r.ok) {
          const found = (await r.json()) as PickedProduct[];
          if (!local?.length || found.length) {
            setItems(found);
            setActive(0);
            setOpen(true);
          }
          if (local && found.length) syncCatalog(true);
        }
      } catch {
        /* বাতিল হয়েছে বা নেট নেই */
      } finally {
        if (ctrl.current === c) setLoading(false);
      }
    }, local ? 300 : 120);
    return () => clearTimeout(t);
  }, [q, ver]);

  function create() {
    if (!onCreate) return;
    const name = q.trim();
    setOpen(false);
    setQ("");
    setItems([]);
    onCreate(name);
  }

  function pick(p: PickedProduct) {
    onPick(p);
    setQ("");
    setItems([]);
    setOpen(false);
    ref.current?.focus();
  }

  // বারকোড পড়লে: কোড হুবহু মিললে সরাসরি যোগ, না হলে সার্চে বসে
  function scanned(code: string) {
    const norm = (v: string | null) => (v ?? "").replace(/\s+/g, "").toLowerCase();
    const hit = catalogReady() ? (searchCatalog(code) ?? []).filter((p) => norm(p.code) === norm(code)) : [];
    if (hit.length === 1) pick(hit[0]);
    else {
      setQ(code);
      ref.current?.focus();
    }
  }

  // তালিকা যথেষ্ট চওড়া হলে (পর্দা নয়, তালিকার নিজের চওড়া দেখে) HishabPati-র মতো এক লাইনে কলাম: নাম | কেনা দাম (যারা দেখতে পারে) | বিক্রি দাম | স্টক
  const costCol = items.some((p) => p.purchasePrice !== undefined);
  const cols = costCol ? "@xl:grid-cols-[minmax(0,1fr)_7rem_7rem_5.5rem]" : "@xl:grid-cols-[minmax(0,1fr)_7rem_5.5rem]";
  return (
    <div className="relative">
      <input
        ref={ref}
        value={q}
        autoFocus={autoFocus}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => items.length && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, items.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (items[active]) pick(items[active]);
            else if (onCreate && q.trim() && !loading) create();
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        placeholder={placeholder}
        className={`${className} ${tools ? "pr-24" : ""}`}
      />
      {tools && (
        <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-0.5">
          {loading && <span className="mr-1 text-xs text-slate-400">{tr("খুঁজছি...")}</span>}
          <VoiceButton onText={(text) => { setQ(text); ref.current?.focus(); }} />
          <ScanButton onCode={scanned} />
        </div>
      )}
      {loading && !tools && <span className="absolute top-1/2 right-3 -translate-y-1/2 text-xs text-slate-400">{tr("খুঁজছি...")}</span>}
      {open && q.trim() && (
        <div className="@container absolute z-20 mt-1 max-h-96 w-full min-w-[min(36rem,calc(100vw-2rem))] overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
          {(onCreate || items.length > 0) && (
            <div className={`sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs @xl:grid ${cols}`}>
              <span className="flex min-w-0 items-center gap-3">
                {onCreate && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={create}
                    className="rounded-md px-1 text-sm font-semibold text-brand-700 hover:underline"
                  >
                    {tr("+ নতুন প্রোডাক্ট")}
                  </button>
                )}
                {items.length > 0 && (
                  <span className="font-medium text-slate-600">{tr("মোট {0}টা", toBn(items.length) + (items.length >= SEARCH_LIMIT ? "+" : ""))}</span>
                )}
              </span>
              {items.length > 0 && (
                <>
                  <span className="text-slate-500 @xl:hidden">{showCost ? tr("কেনা দাম") : tr("বিক্রি দাম")} · {tr("স্টক")}</span>
                  {costCol && <span className="hidden text-right font-medium text-slate-600 @xl:block">{tr("কেনা দাম")}</span>}
                  <span className="hidden text-right font-medium text-slate-600 @xl:block">{tr("বিক্রি দাম")}</span>
                  <span className="hidden text-right font-medium text-slate-600 @xl:block">{tr("স্টক")}</span>
                </>
              )}
            </div>
          )}
          {items.length === 0 && !loading && (
            <div className="p-3 text-sm text-slate-500">
              {tr("কিছু পাওয়া যায়নি")}
              {onCreate && <> · {tr("Enter চাপলে \"{0}\" নামে নতুন প্রোডাক্ট", q.trim())}</>}
            </div>
          )}
          {items.map((p, i) => {
            const sub = [p.code, p.info, p.mrp ? `MRP ${tk(p.mrp)}` : ""].filter(Boolean).join(" · ");
            return (
              <button
                type="button"
                key={p.id}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(p)}
                onMouseEnter={() => setActive(i)}
                className={`flex w-full items-start justify-between gap-3 border-b border-slate-100 px-3 py-2 text-left last:border-b-0 @xl:grid @xl:items-center @xl:py-1.5 ${cols} ${i === active ? "bg-brand-50" : ""}`}
              >
                {/* নাম, পাশে কোড/বাড়তি তথ্য ছোট করে */}
                <div className="min-w-0 @xl:truncate">
                  <span className="font-medium">{p.name}</span>
                  {sub && <span className="block truncate text-xs text-slate-500 @xl:ml-2 @xl:inline">{sub}</span>}
                </div>
                {/* ফোনে আগের মতো ডানে দাম আর নিচে স্টক */}
                <div className="shrink-0 text-right @xl:hidden">
                  <div className="font-semibold">{tk(showCost && p.purchasePrice !== undefined ? p.purchasePrice : p.salePrice)}</div>
                  {!p.isService && <div className={`text-xs ${p.stock <= 0 ? "text-red-600" : "text-slate-500"}`}>{tr("স্টক")} {qtyText(p.stock)}</div>}
                </div>
                {costCol && <div className="money hidden text-right text-sm tabular-nums text-slate-600 @xl:block">{p.purchasePrice !== undefined ? tk(p.purchasePrice) : ""}</div>}
                <div className="hidden text-right text-sm font-semibold tabular-nums @xl:block">{tk(p.salePrice)}</div>
                <div className={`hidden text-right text-sm tabular-nums @xl:block ${!p.isService && p.stock <= 0 ? "font-semibold text-red-600" : "text-slate-600"}`}>
                  {p.isService ? "–" : qtyText(p.stock)}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
