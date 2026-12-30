"use client";

import { t } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { ProductPicker, type PickedProduct } from "@/components/product-picker";
import { cachedProduct, onCatalogChange, syncCatalog } from "@/lib/product-cache";
import { PartyPicker, balanceText, type PickedParty } from "@/components/party-picker";
import { moneyInput, parseMoney, parseQty, qtyText, tk, toBn, todayDhaka } from "@/lib/format";
import { getJson, postJson, uuid } from "@/lib/api-client";
import { PAYMENT_METHODS } from "@/lib/business-types";
import { DateInput } from "@/components/date-input";
import { QuickProduct } from "@/components/quick-product";

type Line = { uid?: string; productId: string; name: string; code?: string | null; unit: string; stock?: number; qty: string; price: string; salePrice: string; oldSale: number };
type Pay = { method: string; amount: string };
export type Draft = {
  v: 1;
  clientKey: string;
  date: string;
  dateTouched?: boolean; // হাতে বদলানো না হলে সবসময় আজকের তারিখ
  party: PickedParty | null;
  supplierBillNo: string;
  lines: Line[];
  discount: string; // টাকায় (৳)
  discPct?: string; // শতাংশে লেখা হলে; থাকলে মোট বদলালে টাকা আবার হিসাব হয়
  credit?: boolean; // বাকিতে কেনা (না হলে পুরো টাকা দেওয়া ধরা হয়)
  payments: Pay[];
  paidTouched?: boolean; // টাকার ঘর হাতে বদলানো হলে
  note: string;
  purchaseOrderId?: string; // পারচেজ অর্ডার থেকে কেনায় আনা হলে
  orderNo?: number;
  advanceAvail?: number; // সাপ্লায়ারকে দেওয়া অগ্রিম যা কাটা যাবে (পয়সা)
  dueDate?: string; // শুধু অর্ডারে: মাল আসার তারিখ
  // পুরোনো ড্রাফট/অর্ডার থেকে আসা: এক মাধ্যমে এক টাকা
  method?: string;
  paid?: string;
};
const empty = (): Draft => ({ v: 1, clientKey: uuid(), date: todayDhaka(), party: null, supplierBillNo: "", lines: [], discount: "", payments: [{ method: "cash", amount: "" }], note: "" });
const newUid = () => Math.random().toString(36).slice(2, 10);

// পুরোনো ড্রাফট (method/paid) নতুন আকারে
function upgrade(s: Draft): Draft {
  const payments = s.payments?.length ? s.payments : [{ method: s.method || "cash", amount: s.paid ?? "" }];
  const paidTouched = s.paidTouched ?? !!(s.paid && parseMoney(s.paid) > 0);
  const credit = s.credit ?? (s.payments ? false : !paidTouched);
  return { ...s, payments, paidTouched, credit, lines: s.lines.map((l) => ({ ...l, uid: l.uid ?? newUid() })) };
}

const pctText = (n: number) => (n ? String(Math.round(n * 100) / 100) : "");

export type DraftLine = Line;

export function PurchaseScreen({
  storageKey,
  mode = "purchase",
  canAddProduct = false,
  units = [],
  edit,
}: {
  storageKey: string;
  mode?: "purchase" | "order";
  canAddProduct?: boolean;
  units?: string[];
  edit?: { id: string; billNo: number; draft: Draft }; // কেনা এডিট (মালিক): আগের লাইন বসানো, সেভ হয় একই নম্বরে
}) {
  const order = mode === "order";
  const router = useRouter();
  const [d, setD] = useState<Draft>(() => edit?.draft ?? empty());
  // সেভ হয়ে পাতা ছাড়ার সময়: এরপর কোনো বদলে (যেমন স্টক নতুন করে আসা) ড্রাফট আর লেখা হবে না
  const leaving = useRef(false);
  const [loaded, setLoaded] = useState(false);
  const [quickName, setQuickName] = useState<string | null>(null);
  const [swapIdx, setSwapIdx] = useState<number | null>(null);
  const [staleNo, setStaleNo] = useState<number | null>(null); // পুরোনো ড্রাফট আগেই সেভ হয়ে গিয়েছিল
  const [state, setState] = useState<{ kind: "idle" | "saving" } | { kind: "error"; msg: string; network?: boolean } | { kind: "done"; id: string; billNo: number; total: number; due: number }>({ kind: "idle" });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const s = raw ? (JSON.parse(raw) as Draft) : null;
      if (s?.v === 1 && s.lines?.length) {
        const u = upgrade(s);
        setD(u.dateTouched || edit ? u : { ...u, date: todayDhaka() });
        // নতুন কেনার ড্রাফট: এই ফর্মটা আগেই সেভ হয়ে গিয়ে থাকলে (একই clientKey) খালি ফর্ম দেখানো
        if (!edit && mode === "purchase" && u.clientKey) {
          getJson<{ id: string; billNo: number } | null>(`/api/purchases?clientKey=${u.clientKey}`).then((r) => {
            if (r.ok && r.data) {
              try {
                localStorage.removeItem(storageKey);
              } catch {}
              setD((x) => (x.clientKey === u.clientKey ? empty() : x));
              setStaleNo(r.data.billNo);
            }
          });
        }
      }
    } catch {}
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);
  useEffect(() => {
    if (!loaded || state.kind === "done" || leaving.current) return;
    try {
      if (d.lines.length) localStorage.setItem(storageKey, JSON.stringify(d));
      else localStorage.removeItem(storageKey);
    } catch {}
  }, [d, loaded, storageKey, state.kind]);

  // লাইনের স্টক এখনকার সংখ্যায় (ব্রাউজারের তালিকা থেকে)
  useEffect(() => {
    if (!loaded) return;
    const refresh = () =>
      setD((x) => {
        let changed = false;
        const lines = x.lines.map((l) => {
          const p = cachedProduct(l.productId);
          if (p && p.stock !== l.stock) {
            changed = true;
            return { ...l, stock: p.stock, code: l.code ?? p.code };
          }
          return l;
        });
        return changed ? { ...x, lines } : x;
      });
    refresh();
    const off = onCatalogChange(refresh);
    syncCatalog();
    return () => {
      off();
    };
  }, [loaded]);

  const up = (p: Partial<Draft>) => {
    if (state.kind === "error") setState({ kind: "idle" });
    setD((x) => ({ ...x, ...p }));
  };
  const lineTotal = (l: Line) => Math.round(parseQty(l.qty) * parseMoney(l.price));
  const subtotal = d.lines.reduce((s, l) => s + lineTotal(l), 0);
  const totalQty = d.lines.reduce((s, l) => s + parseQty(l.qty), 0);
  // ছাড়: শতাংশে লিখলে মোট বদলালে টাকা আবার হিসাব হয়
  const discount = Math.min(subtotal, d.discPct !== undefined ? Math.round((subtotal * (Number(d.discPct.replace(/[০-৯]/g, (c) => String("০১২৩৪৫৬৭৮৯".indexOf(c)))) || 0)) / 100) : parseMoney(d.discount));
  const total = Math.max(0, subtotal - discount);
  // অর্ডার থেকে আনা কেনায় অগ্রিম নিজে থেকে কাটে
  const advFull = !order && d.purchaseOrderId ? Math.min(d.advanceAvail ?? 0, total) : 0;
  // নগদে কেনা: হাতে না বদলালে পুরো টাকা দেওয়া; বাকিতে: শূন্য
  const pays: { method: string; amount: number }[] = d.paidTouched
    ? d.payments.map((p) => ({ method: p.method, amount: parseMoney(p.amount) })).filter((p) => p.amount > 0)
    : d.credit || order
      ? []
      : [{ method: d.payments[0]?.method || "cash", amount: total - advFull }].filter((p) => p.amount > 0);
  const paid = pays.reduce((s, p) => s + p.amount, 0);
  const adv = Math.min(advFull, Math.max(0, total - paid));
  const due = total - paid - adv;

  function add(p: PickedProduct) {
    up({
      lines: [...d.lines, { uid: newUid(), productId: p.id, name: p.name, code: p.code, unit: p.unit, stock: p.stock, qty: "1", price: moneyInput(p.purchasePrice ?? 0), salePrice: moneyInput(p.salePrice), oldSale: p.salePrice }],
    });
  }
  function swap(i: number, p: PickedProduct) {
    up({ lines: d.lines.map((l, j) => (j === i ? { ...l, productId: p.id, name: p.name, code: p.code, unit: p.unit, stock: p.stock, price: moneyInput(p.purchasePrice ?? 0), salePrice: moneyInput(p.salePrice), oldSale: p.salePrice } : l)) });
    setSwapIdx(null);
  }
  const setLine = (i: number, p: Partial<Line>) => up({ lines: d.lines.map((l, j) => (j === i ? { ...l, ...p } : l)) });
  const shownPays: Pay[] = d.paidTouched ? d.payments : [{ method: d.payments[0]?.method || "cash", amount: d.credit || order ? "" : moneyInput(Math.max(0, total - advFull)) }];
  const setPay = (i: number, p: Partial<Pay>) => up({ paidTouched: true, payments: shownPays.map((x, j) => (j === i ? { ...x, ...p } : x)) });

  async function save() {
    if (!d.party) return setState({ kind: "error", msg: t("সাপ্লায়ার বেছে নিন") });
    if (!d.lines.length) return setState({ kind: "error", msg: t("অন্তত একটা প্রোডাক্ট যোগ করুন") });
    if (paid + adv > total) return setState({ kind: "error", msg: t("বিলের চেয়ে বেশি টাকা লেখা হয়েছে") });
    setState({ kind: "saving" });
    const items = d.lines.map((l) => ({ productId: l.productId, qty: parseQty(l.qty), price: parseMoney(l.price), salePrice: parseMoney(l.salePrice) }));
    if (edit) {
      const r = await postJson<{ id: string; billNo: number; total: number; due: number }>(
        `/api/purchases/${edit.id}`,
        { date: d.date, partyId: d.party.id, supplierBillNo: d.supplierBillNo, items, discount, payments: pays, note: d.note },
        20000,
        "PUT",
      );
      if (!r.ok) return setState({ kind: "error", msg: r.error, network: r.network });
      leaving.current = true;
      try {
        localStorage.removeItem(storageKey);
      } catch {}
      syncCatalog(true);
      router.push(`/purchases/${edit.id}?saved=edit`);
      return;
    }
    const r = order
      ? await postJson<{ id: string; billNo: number; total: number; due: number }>("/api/orders", {
          kind: "purchase",
          clientKey: d.clientKey,
          date: d.dateTouched ? d.date : todayDhaka(),
          dueDate: d.dueDate || null,
          partyId: d.party.id,
          items,
          discount,
          advance: paid,
          advanceMethod: pays[0]?.method ?? "cash",
          note: d.note,
        })
      : await postJson<{ id: string; billNo: number; total: number; due: number }>("/api/purchases", {
          clientKey: d.clientKey,
          date: d.dateTouched ? d.date : todayDhaka(),
          partyId: d.party.id,
          supplierBillNo: d.supplierBillNo,
          items,
          discount,
          payments: [...pays, ...(adv ? [{ method: "advance", amount: adv }] : [])],
          note: d.note,
          purchaseOrderId: d.purchaseOrderId ?? null,
        });
    if (!r.ok) return setState({ kind: "error", msg: r.error, network: r.network });
    leaving.current = true;
    try {
      localStorage.removeItem(storageKey);
    } catch {}
    if (!order) {
      // বিক্রির মতো: সেভ হলে সরাসরি সেই কেনার বিস্তারিত পাতা
      syncCatalog(true); // স্টক ও দাম বদলেছে
      // একই ফর্ম আগেই সেভ হয়ে থাকলে সার্ভার আগেরটাই দেয়; পরে করা বদল তাতে নেই
      const late = r.data.total !== total || r.data.due !== due;
      router.push(`/purchases/${r.data.id}?saved=1${late ? "&late=1" : ""}`);
      return;
    }
    setState({ kind: "done", ...r.data });
  }

  if (state.kind === "done") {
    return (
      <div className="card mx-auto mt-6 max-w-md space-y-2 p-6 text-center">
        <div className="text-xl font-semibold text-brand-700">{order ? t("পারচেজ অর্ডার #") : t("কেনা #")}{toBn(state.billNo)} {t("সেভ হয়েছে")}</div>
        <div>{t("মোট")} {tk(state.total)}{state.due > 0 && <> {t("· দেনা")} {tk(state.due)}</>}</div>
        <p className="text-sm text-slate-500">{order ? t("স্টক বদলায়নি। মাল এলে অর্ডারের পাতা থেকে কেনায় নিন।") : t("স্টক বেড়েছে আর কেনা দাম আপডেট হয়েছে।")}</p>
        <div className="flex justify-center gap-2 pt-2">
          <Link href={order ? `/orders/${state.id}` : `/purchases/${state.id}`} className="btn-secondary">{t("বিস্তারিত")}</Link>
          <button className="btn-primary" onClick={() => { leaving.current = false; setD(empty()); setState({ kind: "idle" }); }}>{order ? t("+ আরেকটা অর্ডার") : t("+ আরেকটা কেনা")}</button>
        </div>
      </div>
    );
  }

  const cols = "md:grid-cols-[2rem_minmax(0,1fr)_6.5rem_8rem_8rem_8rem_2rem]";
  const entryRow = (
    <div className={`flex items-center gap-2 p-3 ${d.lines.length ? "border-t border-slate-200" : ""}`}>
      <span className="hidden w-8 shrink-0 text-center text-slate-400 md:block">{d.lines.length ? toBn(d.lines.length + 1) : "#"}</span>
      <div className="min-w-0 flex-1">
        <ProductPicker
          tools
          onPick={add}
          showCost
          onCreate={canAddProduct ? (name) => setQuickName(name) : undefined}
          placeholder={order ? t("কোন প্রোডাক্ট অর্ডার দেবেন? নাম বা কোড লিখুন") : t("কোন প্রোডাক্ট কিনলেন? নাম বা কোড লিখুন")}
        />
      </div>
    </div>
  );

  return (
    <div className="space-y-4 p-4 lg:p-6">
      {staleNo !== null && (
        <div className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700">
          {t("আগের ফর্মটা কেনা #{0} হিসেবে আগেই সেভ হয়ে গেছে, তাই নতুন খালি ফর্ম খোলা হলো।", toBn(staleNo))}{" "}
          <Link href="/purchases" className="underline">{t("কেনার তালিকা")}</Link>
        </div>
      )}
      {quickName !== null && (
        <QuickProduct
          name={quickName}
          units={units}
          showCost
          onClose={() => setQuickName(null)}
          onDone={(p) => {
            setQuickName(null);
            add(p);
          }}
        />
      )}
      {d.purchaseOrderId && d.orderNo && (
        <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{t("পারচেজ অর্ডার #{0}-এর বাকি মাল আনা হয়েছে। যা এসেছে সেটুকু রেখে সেভ করুন।", toBn(d.orderNo))}</div>
      )}

      {/* উপরে সাপ্লায়ার, মেমো, তারিখ, নগদ/বাকি */}
      <div className="card grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
        <div className="min-w-0">
          <div className="label">{t("সাপ্লায়ার *")}</div>
          <PartyPicker type="supplier" value={d.party} onChange={(party) => up({ party })} />
        </div>
        <div className="flex flex-wrap items-end gap-3">
          {order ? (
            <div>
              <div className="label">{t("মাল আসার তারিখ")}</div>
              <DateInput className="w-auto" value={d.dueDate ?? ""} min={d.date} onChange={(v) => up({ dueDate: v })} />
            </div>
          ) : (
            <div>
              <div className="label">{t("সাপ্লায়ারের মেমো নং")}</div>
              <input className="input w-40" value={d.supplierBillNo} onChange={(e) => up({ supplierBillNo: e.target.value })} />
            </div>
          )}
          <div>
            <div className="label">{order ? t("অর্ডারের তারিখ") : t("তারিখ")}</div>
            <DateInput className="w-auto" value={d.date} max={todayDhaka()} onChange={(v) => up({ date: v, dateTouched: true })} />
          </div>
          {!order && (
            <div>
              <div className="label">{t("কেনার ধরন")}</div>
              <Seg
                options={[
                  [t("নগদ"), !d.credit, () => up({ credit: false, paidTouched: false })],
                  [t("বাকি"), !!d.credit, () => up({ credit: true, paidTouched: false })],
                ]}
              />
            </div>
          )}
        </div>
      </div>

      {/* আইটেমের টেবিল, পুরো চওড়া */}
      <div className="card">
        <div className={`hidden gap-2 border-b border-slate-200 px-3 py-2 text-xs font-semibold text-slate-500 md:grid ${cols}`}>
          <span className="text-center">{t("ক্রম")}</span>
          <span>{t("আইটেম")}</span>
          <span>{t("পরিমাণ")}</span>
          <span>{t("কেনা দাম")}</span>
          <span>{t("বিক্রি দাম")}</span>
          <span>{t("মোট দাম")}</span>
          <span />
        </div>
        {d.lines.length === 0 ? (
          <>
            {entryRow}
            <div className="p-8 pt-4 text-center text-slate-500">
              {t("প্রোডাক্ট খুঁজে Enter চাপুন বা ক্লিক করুন।")}
              {canAddProduct ? (
                <div className="mt-1 text-sm">{t("তালিকায় না থাকলে \"+ নতুন প্রোডাক্ট\" থেকে এখনই বানানো যায়।")}</div>
              ) : (
                <div className="mt-1 text-sm">{t("নতুন প্রোডাক্ট হলে আগে")} <Link href="/products/new" className="text-brand-700 underline">{t("প্রোডাক্ট যোগ")}</Link> {t("করুন।")}</div>
              )}
            </div>
          </>
        ) : (
          <div className="divide-y divide-slate-100">
            {d.lines.map((l, i) => (
              <div key={l.uid ?? `${l.productId}:${i}`} className={`grid grid-cols-2 gap-2 p-3 md:items-start md:py-2 ${cols}`}>
                <span className="hidden h-10 items-center justify-center text-sm text-slate-500 md:flex">{toBn(i + 1)}</span>
                <div className="col-span-2 flex min-w-0 items-start gap-2 md:col-span-1">
                  <span className="pt-2.5 text-sm text-slate-400 md:hidden">{toBn(i + 1)}.</span>
                  <div className="min-w-0 flex-1">
                    {swapIdx === i ? (
                      <div className="flex items-center gap-1.5">
                        <div className="min-w-0 flex-1">
                          <ProductPicker autoFocus showCost className="input h-10" placeholder={t("অন্য প্রোডাক্ট খুঁজুন...")} onPick={(p) => swap(i, p)} />
                        </div>
                        <button type="button" className="btn-secondary h-10 px-2 text-sm" onClick={() => setSwapIdx(null)}>{t("বাতিল")}</button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="flex h-10 w-full items-center truncate rounded-xl border border-slate-200 bg-(--nx-surface) px-3 text-left text-[15px] font-medium hover:border-brand-500"
                        title={t("চাপ দিয়ে অন্য প্রোডাক্ট বাছুন")}
                        onClick={() => setSwapIdx(i)}
                      >
                        <span className="truncate">{l.name}</span>
                      </button>
                    )}
                    <div className="mt-0.5 px-1 text-xs text-slate-500">
                      {l.code && <>{l.code} · </>}
                      {l.stock !== undefined && <>{t("এখন স্টক")} {qtyText(l.stock)} {t(l.unit ?? "")}</>}
                    </div>
                  </div>
                  <button className="flex h-10 w-8 shrink-0 items-center justify-center text-slate-400 hover:text-red-600 md:hidden" onClick={() => up({ lines: d.lines.filter((_, j) => j !== i) })} title={t("বাদ দিন")} aria-label={t("বাদ দিন")}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <label className="block text-xs text-slate-500">
                  <span className="mb-0.5 block md:hidden">{t("পরিমাণ")}</span>
                  <input className="input h-10 text-right" inputMode="decimal" value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value })} onFocus={(e) => e.target.select()} aria-label={t("পরিমাণ")} />
                </label>
                <label className="block text-xs text-slate-500">
                  <span className="mb-0.5 block md:hidden">{t("কেনা দাম")}</span>
                  <input className="input h-10 text-right" inputMode="decimal" value={l.price} onChange={(e) => setLine(i, { price: e.target.value })} onFocus={(e) => e.target.select()} aria-label={t("কেনা দাম")} />
                </label>
                <label className="block text-xs text-slate-500">
                  <span className="mb-0.5 block md:hidden">{t("বিক্রি দাম")}</span>
                  <input className="input h-10 text-right" inputMode="decimal" value={l.salePrice} onChange={(e) => setLine(i, { salePrice: e.target.value })} onFocus={(e) => e.target.select()} aria-label={t("বিক্রি দাম")} />
                  {parseMoney(l.salePrice) !== l.oldSale && parseMoney(l.salePrice) > 0 && <span className="mt-0.5 block text-[11px] leading-tight text-brand-700">{t("আগে {0}", tk(l.oldSale))}</span>}
                </label>
                <div className="block text-xs text-slate-500">
                  <span className="mb-0.5 block md:hidden">{t("মোট দাম")}</span>
                  <div className="input flex h-10 items-center justify-end bg-slate-50 font-semibold text-slate-900">{tk(lineTotal(l))}</div>
                </div>
                <button className="hidden h-10 items-center justify-center text-slate-400 hover:text-red-600 md:flex" onClick={() => up({ lines: d.lines.filter((_, j) => j !== i) })} title={t("বাদ দিন")} aria-label={t("বাদ দিন")}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            {entryRow}
            <div className={`grid grid-cols-2 gap-2 border-t border-slate-200 px-3 py-2 text-sm font-semibold md:grid ${cols}`}>
              <span className="hidden md:block" />
              <span className="text-slate-500 md:text-right">{t("মোট")}</span>
              <span className="text-right">{qtyText(totalQty)}</span>
              <span className="hidden md:block" />
              <span className="hidden md:block" />
              <span className="col-span-2 text-right md:col-span-1">{tk(subtotal)}</span>
              <span className="hidden md:block" />
            </div>
          </div>
        )}
      </div>

      {/* নিচে বাঁয়ে টাকা দেওয়া (কয়েক মাধ্যমে), ডানে হিসাব */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card space-y-2 p-4">
          <div className="label mb-0">{order ? t("অগ্রিম দিলে (ঐচ্ছিক)") : t("টাকা দেওয়া")}</div>
          {shownPays.map((p, i) => (
            <div key={i} className="flex gap-2">
              <select className="input h-10 w-32" value={p.method} onChange={(e) => setPay(i, { method: e.target.value })}>
                {PAYMENT_METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
              <input className="input h-10 text-right" inputMode="decimal" placeholder={order ? t("অগ্রিম কত দিলেন") : t("কত টাকা দিলেন")} value={p.amount} onChange={(e) => setPay(i, { amount: e.target.value })} onFocus={(e) => e.target.select()} />
              {shownPays.length > 1 && (
                <button className="flex h-10 w-8 shrink-0 items-center justify-center text-slate-400 hover:text-red-600" onClick={() => up({ paidTouched: true, payments: shownPays.filter((_, j) => j !== i) })} aria-label={t("বাদ দিন")}>
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <button className="btn-secondary h-9 px-3 text-sm" onClick={() => up({ paidTouched: true, payments: [...shownPays, { method: shownPays.some((p) => p.method === "cash") ? "bkash" : "cash", amount: "" }] })}>{t("+ আরেক মাধ্যমে")}</button>
            {!order && (
              <button className="btn-secondary h-9 px-3 text-sm" onClick={() => up({ paidTouched: false, credit: false })}>{t("পুরোটা দিয়েছি")}</button>
            )}
          </div>
          <input className="input mt-2" placeholder={t("নোট (ঐচ্ছিক)")} value={d.note} onChange={(e) => up({ note: e.target.value })} />
        </div>

        <div className="card space-y-2 p-4">
          <Row label={t("মোট")}>{tk(subtotal)}</Row>
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-600">{t("ছাড়")}</span>
            <div className="flex h-10 w-56 overflow-hidden rounded-xl border border-slate-300 bg-(--nx-surface) focus-within:border-brand-600">
              <input
                className="w-0 min-w-0 flex-1 bg-transparent px-2 text-right text-sm text-slate-900 outline-none"
                inputMode="decimal"
                placeholder="0"
                value={d.discPct ?? pctText(subtotal ? (discount * 100) / subtotal : 0)}
                onChange={(e) => up({ discPct: e.target.value })}
                onFocus={(e) => e.target.select()}
                aria-label={t("ছাড় শতাংশে")}
              />
              <span className="flex items-center bg-slate-100 px-1.5 text-xs font-semibold text-slate-600">%</span>
              <span className="flex items-center border-l border-slate-200 bg-slate-100 px-1.5 text-xs font-semibold text-slate-600">৳</span>
              <input
                className="w-0 min-w-0 flex-1 bg-transparent px-2 text-right text-sm text-slate-900 outline-none"
                inputMode="decimal"
                placeholder="0"
                value={d.discPct !== undefined ? moneyInput(discount) : d.discount}
                onChange={(e) => up({ discount: e.target.value, discPct: undefined })}
                onFocus={(e) => e.target.select()}
                aria-label={t("ছাড় টাকায়")}
              />
            </div>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-xl font-bold"><span>{t("সর্বমোট")}</span><span>{tk(total)}</span></div>
          {adv > 0 && <Row label={t("অর্ডারের অগ্রিম থেকে")}>{tk(adv)}</Row>}
          <Row label={order ? t("অগ্রিম") : t("দেওয়া হলো")}>{tk(paid)}</Row>
          {!order && due > 0 && <div className="flex justify-between rounded-lg bg-red-50 p-2 font-semibold text-red-700"><span>{t("দেনা থাকবে")}</span><span>{tk(due)}</span></div>}
          {order && <Row label={t("মাল এলে দিতে হবে")}>{tk(due)}</Row>}
          {!order && d.party && due > 0 && <p className="text-xs text-slate-500">{t("সেভের পর")} {d.party.name}{t("-এর")} {balanceText(d.party.balance - due)}</p>}
          {state.kind === "error" && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {state.msg}
              {state.network && <div>{t("ড্রাফট রাখা আছে, আবার চেষ্টা করুন; দুইবার সেভ হবে না।")}</div>}
            </div>
          )}
          <button className="btn-primary w-full py-3" disabled={state.kind === "saving"} onClick={save}>
            {state.kind === "saving" ? t("সেভ হচ্ছে...") : state.kind === "error" ? t("আবার চেষ্টা") : order ? t("অর্ডার সেভ করুন") : edit ? t("এডিট সেভ করুন") : t("কেনা সেভ করুন")}
          </button>
        </div>
      </div>
    </div>
  );
}

function Seg({ options }: { options: [string, boolean, () => void][] }) {
  return (
    <div className="flex h-[42px] overflow-hidden rounded-xl border border-slate-300 text-sm">
      {options.map(([label, on, fn]) => (
        <button key={label} type="button" className={`px-4 ${on ? "bg-brand-600 font-medium text-ink-900" : "bg-(--nx-surface) text-slate-600"}`} onClick={fn}>
          {label}
        </button>
      ))}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between">
      <span className="text-slate-600">{label}</span>
      <span>{children}</span>
    </div>
  );
}
