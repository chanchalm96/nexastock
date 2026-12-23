"use client";

import { t as tr } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";
import { qtyText, tk } from "@/lib/format";
import { catalogReady, onCatalogChange, searchCatalog, syncCatalog } from "@/lib/product-cache";

export type PickedProduct = {
  id: string;
  name: string;
  code: string | null;
  unit: string;
  salePrice: number;
  purchasePrice?: number;
  stock: number;
  isService: boolean;
  info: string;
};

// নাম/কোড/বাড়তি ঘর লিখলে নিচে ফলাফল; ↑↓ দিয়ে বাছাই, Enter দিয়ে যোগ
export function ProductPicker({ onPick, placeholder = tr("প্রোডাক্টের নাম, কোড বা মডেল লিখুন..."), showCost = false, autoFocus = true }: {
  onPick: (p: PickedProduct) => void;
  placeholder?: string;
  showCost?: boolean;
  autoFocus?: boolean;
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

  function pick(p: PickedProduct) {
    onPick(p);
    setQ("");
    setItems([]);
    setOpen(false);
    ref.current?.focus();
  }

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
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        placeholder={placeholder}
        className="input py-3 text-lg"
      />
      {loading && <span className="absolute top-1/2 right-3 -translate-y-1/2 text-xs text-slate-400">{tr("খুঁজছি...")}</span>}
      {open && q.trim() && (
        <div className="absolute z-20 mt-1 max-h-96 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
          {items.length === 0 && !loading && <div className="p-3 text-sm text-slate-500">{tr("কিছু পাওয়া যায়নি")}</div>}
          {items.map((p, i) => (
            <button
              type="button"
              key={p.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(p)}
              onMouseEnter={() => setActive(i)}
              className={`flex w-full items-start justify-between gap-3 px-3 py-2 text-left ${i === active ? "bg-brand-50" : ""}`}
            >
              <div className="min-w-0">
                <div className="font-medium">{p.name}</div>
                <div className="truncate text-xs text-slate-500">{[p.code, p.info].filter(Boolean).join(" · ")}</div>
              </div>
              <div className="shrink-0 text-right">
                <div className="font-semibold">{tk(showCost && p.purchasePrice !== undefined ? p.purchasePrice : p.salePrice)}</div>
                {!p.isService && <div className={`text-xs ${p.stock <= 0 ? "text-red-600" : "text-slate-500"}`}>{tr("স্টক")} {qtyText(p.stock)}</div>}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
