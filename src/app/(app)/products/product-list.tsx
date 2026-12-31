"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { t } from "@/lib/i18n";
import { qtyText, tk, toBn } from "@/lib/format";
import { catalogReady, onCatalogChange, searchCatalog, syncCatalog } from "@/lib/product-cache";
import { sortByStock, type StockSort } from "@/lib/stock-sort";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { BulkBar } from "./bulk-bar";

export type ListRow = {
  id: string;
  name: string;
  code: string | null;
  attributes: Record<string, string>;
  category: string | null;
  cost: number | null;
  salePrice: number;
  stock: number;
  unit: string | null;
  isService: boolean;
  lowStock: number | null;
};


function isLow(p: ListRow, defaultLow: number | null) {
  const lim = p.lowStock ?? defaultLow;
  return !p.isService && lim !== null && p.stock <= lim;
}

// সার্চের ঘরে লিখলেই ব্রাউজারে রাখা তালিকা থেকে সাথে সাথে ফলাফল; সার্ভারের উত্তর এলে সেটাই দেখায়
export function ProductList({
  rows,
  serverQ,
  cols,
  showCost,
  defaultLow,
  catId,
  lowOnly,
  catNames,
  sort,
  params,
  liveMax = 100,
  total,
  offset = 0,
  q: urlQ = "",
  bulk,
  inactiveView = false,
  empty,
  footer,
}: {
  rows: ListRow[];
  serverQ: string;
  cols: { key: string; label: string }[];
  showCost: boolean;
  defaultLow: number | null;
  catId: string | null;
  lowOnly: boolean;
  catNames: Record<string, string>;
  sort: StockSort | null;
  params: Record<string, string | undefined>;
  liveMax?: number;
  /** সার্ভারের মোট মিল আর এই পাতার শুরু; ফোনে নিচে টানলে বাকিটা আসে */
  total?: number;
  offset?: number;
  q?: string;
  /** মালিকের জন্য একসাথে বাছাই; না দিলে টিক বক্স দেখায় না */
  bulk?: { categories: { id: string; name: string }[]; fields: { key: string; label: string }[] } | null;
  inactiveView?: boolean;
  empty: ReactNode;
  footer: ReactNode;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const [, setTick] = useState(0);
  // ফোনে নিচে টানলে আরও: সার্ভারের পরের সারি, আর লিখতে লিখতে সার্চে আরও দেখানো
  const [more, setMore] = useState<ListRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const [liveShow, setLiveShow] = useState(liveMax);
  const sentinel = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const listKey = `${urlQ}|${catId}|${lowOnly}|${sort}|${offset}|${rows.length}|${rows[0]?.id ?? ""}`;
  useEffect(() => {
    setMore([]);
    setMoreFailed(false);
    setSel(new Set());
  }, [listKey]);

  useEffect(() => {
    syncCatalog();
    const off = onCatalogChange(() => setTick((n) => n + 1));
    const onSearch = (e: Event) => {
      const d = (e as CustomEvent<{ path: string; param: string; value: string }>).detail;
      if (d?.param === "q" && d.path === "/products") setTyped(d.value);
    };
    window.addEventListener("nx:search", onSearch);
    return () => {
      off();
      window.removeEventListener("nx:search", onSearch);
    };
  }, []);

  // সার্ভার নতুন লেখার ফলাফল পাঠালে নিজের হিসাব ছেড়ে দাও
  const q = (typed ?? serverQ).trim();
  const live = !inactiveView && typed !== null && q !== serverQ.trim() && q !== "" && catalogReady();
  useEffect(() => setLiveShow(liveMax), [q, liveMax]);

  let shown = rows;
  let liveCount = 0;
  if (live) {
    const found = searchCatalog(q, 5000).filter((p) => !catId || p.categoryId === catId);
    const mapped: ListRow[] = found.map((p) => ({
      id: p.id,
      name: p.name,
      code: p.code,
      attributes: p.attrs ?? {},
      category: p.categoryId ? catNames[p.categoryId] ?? null : null,
      cost: p.purchasePrice ?? null,
      salePrice: p.salePrice,
      stock: p.stock,
      unit: p.unit,
      isService: p.isService,
      lowStock: p.lowStock ?? null,
    }));
    const filtered = sortByStock(lowOnly ? mapped.filter((p) => isLow(p, defaultLow)) : mapped, sort ?? undefined);
    liveCount = filtered.length;
    shown = filtered.slice(0, liveShow);
  }
  const phoneRows = live ? shown : [...rows, ...more];
  const toggle = (id: string) => setSel((s0) => {
    const s1 = new Set(s0);
    if (s1.has(id)) s1.delete(id);
    else s1.add(id);
    return s1;
  });
  const allOn = (list: ListRow[]) => list.length > 0 && list.every((p) => sel.has(p.id));
  const setAll = (list: ListRow[], on: boolean) => setSel((s0) => {
    const s1 = new Set(s0);
    for (const p of list) {
      if (on) s1.add(p.id);
      else s1.delete(p.id);
    }
    return s1;
  });
  const bar = bulk ? <BulkBar ids={[...sel]} categories={bulk.categories} fields={bulk.fields} inactiveView={inactiveView} onClear={() => setSel(new Set())} /> : null;
  const serverLeft = !live && total !== undefined && offset + rows.length + more.length < total;
  const liveLeft = live && liveCount > shown.length;

  const loadMore = async () => {
    if (live) {
      setLiveShow((n) => n + liveMax);
      return;
    }
    if (loading || !serverLeft) return;
    setLoading(true);
    setMoreFailed(false);
    try {
      const u = new URLSearchParams(Object.entries({ q: urlQ || undefined, cat: catId ?? undefined, low: lowOnly ? "1" : undefined, off: inactiveView ? "1" : undefined, sort: sort ?? undefined,
        offset: String(offset + rows.length + more.length), limit: "100" }).filter(([, v]) => v) as [string, string][]);
      const res = await fetch(`/api/products/list?${u}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { rows: ListRow[] };
      setMore((m) => {
        const seen = new Set([...rows, ...m].map((r) => r.id));
        return [...m, ...data.rows.filter((r) => !seen.has(r.id))];
      });
    } catch {
      setMoreFailed(true);
    } finally {
      setLoading(false);
    }
  };
  const loadRef = useRef(loadMore);
  loadRef.current = loadMore;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const ob = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting) && window.matchMedia("(max-width: 767px)").matches) loadRef.current();
    }, { rootMargin: "400px" });
    ob.observe(el);
    return () => ob.disconnect();
  });

  // স্টকের তীর: চাপলে কম থেকে বেশি → বেশি থেকে কম → আগের মতো (নাম অনুযায়ী)
  const next: StockSort | null = sort === null ? "stock_asc" : sort === "stock_asc" ? "stock_desc" : null;
  const sortHref = (() => {
    const u = new URLSearchParams(Object.entries({ ...params, q: q || undefined, sort: next ?? undefined }).filter(([, v]) => v) as [string, string][]);
    const qs = u.toString();
    return qs ? `/products?${qs}` : "/products";
  })();
  const SortIcon = sort === "stock_asc" ? ArrowUp : sort === "stock_desc" ? ArrowDown : ArrowUpDown;
  const sortTitle = sort === "stock_asc" ? t("কম স্টক আগে") : sort === "stock_desc" ? t("বেশি স্টক আগে") : t("স্টক অনুযায়ী সাজান");

  if (shown.length === 0) return <>{live ? <div className="card p-8 text-center text-slate-500">{t("কিছু পাওয়া যায়নি")}</div> : empty}</>;

  return (
    <>
      {live && (
        <div className="mb-2 text-xs text-slate-500">
          {t("মোট")} {toBn(liveCount)}{t("টা প্রোডাক্ট")}
          {liveCount > shown.length && <> · <span className="hidden md:inline">{t("প্রথম {0}টা দেখানো হচ্ছে", toBn(shown.length))}</span></>}
        </div>
      )}
      {/* বড় স্ক্রিনে টেবিল */}
      <div className="card hidden overflow-x-auto md:block">
        <table className="table">
          <thead>
            <tr>
              {bulk && (
                <th className="w-8">
                  <input type="checkbox" className="h-4 w-4 accent-brand-600" aria-label={t("এই পাতার সব বাছুন")} checked={allOn(shown)} onChange={(e) => setAll(shown, e.target.checked)} />
                </th>
              )}
              <th>{t("নাম")}</th>
              {cols.map((c) => <th key={c.key}>{t(c.label)}</th>)}
              <th>{t("ক্যাটাগরি")}</th>
              {showCost && <th className="text-right">{t("কেনা দাম")}</th>}
              <th className="text-right">{t("বিক্রি দাম")}</th>
              <th className="text-right">
                <Link href={sortHref} scroll={false} title={sortTitle} aria-label={sortTitle}
                  className={`inline-flex items-center gap-1 rounded px-1 hover:text-brand-700 ${sort ? "text-brand-700" : ""}`}>
                  {t("স্টক")} <SortIcon className="h-3.5 w-3.5" />
                </Link>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => {
              const low = isLow(p, defaultLow);
              return (
                <tr key={p.id} className={`hover:bg-slate-50 ${sel.has(p.id) ? "bg-brand-50" : ""}`}>
                  {bulk && (
                    <td>
                      <input type="checkbox" className="h-4 w-4 accent-brand-600" aria-label={p.name} checked={sel.has(p.id)} onChange={() => toggle(p.id)} />
                    </td>
                  )}
                  <td>
                    <Link href={`/products/${p.id}`} className="font-medium text-slate-900 hover:text-brand-700">{p.name}</Link>
                    {p.code && <div className="text-xs text-slate-500">{p.code}</div>}
                  </td>
                  {cols.map((c) => <td key={c.key} className="text-slate-600">{p.attributes[c.key] ?? ""}</td>)}
                  <td className="text-slate-600">{p.category ? t(p.category) : ""}</td>
                  {showCost && <td className="text-right"><span className="money">{p.cost !== null ? tk(p.cost) : ""}</span></td>}
                  <td className="text-right font-medium">{tk(p.salePrice)}</td>
                  <td className="text-right">
                    {p.isService ? <span className="text-slate-400">{t("সার্ভিস")}</span> : (
                      <span className={low ? "badge bg-red-50 text-red-700" : p.stock <= 0 ? "text-red-600" : ""}>{qtyText(p.stock)} {t(p.unit ?? "")}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {/* মোবাইলে কার্ড */}
      <div className="space-y-2 md:hidden">
        <div className="flex items-center justify-between gap-2">
          {bulk ? (
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={allOn(phoneRows)} onChange={(e) => setAll(phoneRows, e.target.checked)} />
              {t("সব বাছুন")}
            </label>
          ) : <span />}
          <Link href={sortHref} scroll={false} className={`btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-xs ${sort ? "border-brand-500 text-brand-700" : ""}`}>
            <SortIcon className="h-3.5 w-3.5" /> {sort ? sortTitle : t("স্টক অনুযায়ী সাজান")}
          </Link>
        </div>
        {phoneRows.map((p) => {
          const low = isLow(p, defaultLow);
          return (
            <div key={p.id} className={`flex items-stretch gap-2 ${sel.has(p.id) ? "rounded-xl ring-2 ring-brand-400" : ""}`}>
              {bulk && (
                <label className="card flex items-center px-2.5">
                  <input type="checkbox" className="h-5 w-5 accent-brand-600" aria-label={p.name} checked={sel.has(p.id)} onChange={() => toggle(p.id)} />
                </label>
              )}
            <Link href={`/products/${p.id}`} className="card block min-w-0 flex-1 p-3">
              <div className="flex justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium">{p.name}</div>
                  <div className="truncate text-xs text-slate-500">
                    {[p.code, ...cols.map((c) => p.attributes[c.key])].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-semibold">{tk(p.salePrice)}</div>
                  {showCost && !p.isService && p.cost !== null && <div className="text-xs text-slate-500">{t("কেনা দাম")} <span className="money">{tk(p.cost)}</span></div>}
                  {!p.isService && <div className={`text-xs ${low || p.stock <= 0 ? "text-red-600" : "text-slate-500"}`}>{t("স্টক")} {qtyText(p.stock)} {t(p.unit ?? "")}</div>}
                </div>
              </div>
            </Link>
            </div>
          );
        })}
      </div>
      {/* ফোনে নিচে টানলে পরের ১০০টা নিজে আসে; পাতা ভাগ শুধু বড় পর্দায় */}
      {(serverLeft || liveLeft) && (
        <div ref={sentinel} className="py-4 text-center text-sm text-slate-500 md:hidden">
          {loading ? t("আরও আনছি…") : moreFailed ? (
            <button type="button" onClick={loadMore} className="btn-secondary">{t("আবার চেষ্টা করুন")}</button>
          ) : (
            <button type="button" onClick={loadMore} className="btn-secondary">{t("আরও দেখুন")}</button>
          )}
        </div>
      )}
      {!live && !serverLeft && total !== undefined && total > rows.length && (
        <div className="py-3 text-center text-xs text-slate-400 md:hidden">{t("সব দেখানো হয়েছে")} ({toBn(total)})</div>
      )}
      {!live && <div className="hidden md:block">{footer}</div>}
      {bar}
      {bulk && sel.size > 0 && <div className="h-40" />}
    </>
  );
}
