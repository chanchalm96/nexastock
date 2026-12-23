"use client";

import { t } from "@/lib/i18n";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ProductPicker, type PickedProduct } from "@/components/product-picker";
import { syncCatalog } from "@/lib/product-cache";
import { PartyPicker, balanceText, type PickedParty } from "@/components/party-picker";
import { moneyInput, parseMoney, parseQty, tk, toBn, todayDhaka } from "@/lib/format";
import { postJson, uuid } from "@/lib/api-client";
import { PAYMENT_METHODS } from "@/lib/business-types";
import { DateInput } from "@/components/date-input";

type Line = { productId: string; name: string; unit: string; qty: string; price: string; salePrice: string; oldSale: number };
type Draft = {
  v: 1;
  clientKey: string;
  date: string;
  dateTouched?: boolean; // হাতে বদলানো না হলে সবসময় আজকের তারিখ
  party: PickedParty | null;
  supplierBillNo: string;
  lines: Line[];
  discount: string;
  method: string;
  paid: string;
  note: string;
  purchaseOrderId?: string; // পারচেজ অর্ডার থেকে কেনায় আনা হলে
  orderNo?: number;
  advanceAvail?: number; // সাপ্লায়ারকে দেওয়া অগ্রিম যা কাটা যাবে (পয়সা)
  dueDate?: string; // শুধু অর্ডারে: মাল আসার তারিখ
};
const empty = (): Draft => ({ v: 1, clientKey: uuid(), date: todayDhaka(), party: null, supplierBillNo: "", lines: [], discount: "", method: "cash", paid: "", note: "" });

export function PurchaseScreen({ storageKey, mode = "purchase" }: { storageKey: string; mode?: "purchase" | "order" }) {
  const order = mode === "order";
  const [d, setD] = useState<Draft>(empty);
  const [loaded, setLoaded] = useState(false);
  const [state, setState] = useState<{ kind: "idle" | "saving" } | { kind: "error"; msg: string; network?: boolean } | { kind: "done"; id: string; billNo: number; total: number; due: number }>({ kind: "idle" });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const s = raw ? (JSON.parse(raw) as Draft) : null;
      if (s?.v === 1 && s.lines?.length) setD(s.dateTouched ? s : { ...s, date: todayDhaka() });
    } catch {}
    setLoaded(true);
  }, [storageKey]);
  useEffect(() => {
    if (!loaded || state.kind === "done") return;
    try {
      if (d.lines.length) localStorage.setItem(storageKey, JSON.stringify(d));
      else localStorage.removeItem(storageKey);
    } catch {}
  }, [d, loaded, storageKey, state.kind]);

  const up = (p: Partial<Draft>) => {
    if (state.kind === "error") setState({ kind: "idle" });
    setD((x) => ({ ...x, ...p }));
  };
  const subtotal = d.lines.reduce((s, l) => s + Math.round(parseQty(l.qty) * parseMoney(l.price)), 0);
  const total = Math.max(0, subtotal - parseMoney(d.discount));
  const paid = parseMoney(d.paid);
  // অর্ডার থেকে আনা কেনায় অগ্রিম নিজে থেকে কাটে
  const adv = !order && d.purchaseOrderId ? Math.min(d.advanceAvail ?? 0, Math.max(0, total - paid)) : 0;
  const due = total - paid - adv;

  function add(p: PickedProduct) {
    if (d.lines.some((l) => l.productId === p.id)) return;
    up({ lines: [...d.lines, { productId: p.id, name: p.name, unit: p.unit, qty: "1", price: moneyInput(p.purchasePrice ?? 0), salePrice: moneyInput(p.salePrice), oldSale: p.salePrice }] });
  }
  const setLine = (i: number, p: Partial<Line>) => up({ lines: d.lines.map((l, j) => (j === i ? { ...l, ...p } : l)) });

  async function save() {
    if (!d.party) return setState({ kind: "error", msg: t("সাপ্লায়ার বেছে নিন") });
    if (!d.lines.length) return setState({ kind: "error", msg: t("অন্তত একটা প্রোডাক্ট যোগ করুন") });
    if (paid > total) return setState({ kind: "error", msg: t("বিলের চেয়ে বেশি টাকা লেখা হয়েছে") });
    setState({ kind: "saving" });
    const items = d.lines.map((l) => ({ productId: l.productId, qty: parseQty(l.qty), price: parseMoney(l.price), salePrice: parseMoney(l.salePrice) }));
    const r = order
      ? await postJson<{ id: string; billNo: number; total: number; due: number }>("/api/orders", {
          kind: "purchase",
          clientKey: d.clientKey,
          date: d.dateTouched ? d.date : todayDhaka(),
          dueDate: d.dueDate || null,
          partyId: d.party.id,
          items,
          discount: parseMoney(d.discount),
          advance: paid,
          advanceMethod: d.method,
          note: d.note,
        })
      : await postJson<{ id: string; billNo: number; total: number; due: number }>("/api/purchases", {
          clientKey: d.clientKey,
          date: d.dateTouched ? d.date : todayDhaka(),
          partyId: d.party.id,
          supplierBillNo: d.supplierBillNo,
          items,
          discount: parseMoney(d.discount),
          payments: [...(paid ? [{ method: d.method, amount: paid }] : []), ...(adv ? [{ method: "advance", amount: adv }] : [])],
          note: d.note,
          purchaseOrderId: d.purchaseOrderId ?? null,
        });
    if (!r.ok) return setState({ kind: "error", msg: r.error, network: r.network });
    try {
      localStorage.removeItem(storageKey);
    } catch {}
    if (!order) syncCatalog(true); // স্টক ও দাম বদলেছে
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
          <button className="btn-primary" onClick={() => { setD(empty()); setState({ kind: "idle" }); }}>{order ? t("+ আরেকটা অর্ডার") : t("+ আরেকটা কেনা")}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4 p-4 lg:grid-cols-[1fr_360px] lg:p-6">
      <div className="space-y-3">
        {d.purchaseOrderId && d.orderNo && (
          <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{t("পারচেজ অর্ডার #{0}-এর বাকি মাল আনা হয়েছে। যা এসেছে সেটুকু রেখে সেভ করুন।", toBn(d.orderNo))}</div>
        )}
        {d.lines.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
            {t("প্রোডাক্ট খুঁজে যোগ করুন। নতুন প্রোডাক্ট হলে আগে")} <Link href="/products/new" className="text-brand-700 underline">{t("প্রোডাক্ট যোগ")}</Link> {t("করুন।")}
          </div>
        ) : (
          <div className="card divide-y divide-slate-100">
            <div className="hidden grid-cols-[1fr_80px_110px_110px_100px_24px] gap-2 px-3 py-2 text-xs text-slate-500 sm:grid">
              <span>{t("প্রোডাক্ট")}</span><span>{t("পরিমাণ")}</span><span>{t("কেনা দাম")}</span><span>{t("নতুন বিক্রি দাম")}</span><span className="text-right">{t("মোট")}</span><span />
            </div>
            {d.lines.map((l, i) => (
              <div key={l.productId} className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-[1fr_80px_110px_110px_100px_24px] sm:items-center">
                <div className="col-span-2 font-medium sm:col-span-1">{l.name}</div>
                <input className="input h-9" inputMode="decimal" value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value })} aria-label={t("পরিমাণ")} placeholder={t("পরিমাণ")} />
                <input className="input h-9" inputMode="decimal" value={l.price} onChange={(e) => setLine(i, { price: e.target.value })} aria-label={t("কেনা দাম")} placeholder={t("কেনা দাম")} />
                <input className="input h-9" inputMode="decimal" value={l.salePrice} onChange={(e) => setLine(i, { salePrice: e.target.value })} aria-label={t("বিক্রি দাম")} placeholder={t("বিক্রি দাম")} />
                <div className="text-right font-semibold">{tk(Math.round(parseQty(l.qty) * parseMoney(l.price)))}</div>
                <button className="text-slate-400" onClick={() => up({ lines: d.lines.filter((_, j) => j !== i) })}>✕</button>
              </div>
            ))}
          </div>
        )}
        {/* লেখার ঘর তালিকার নিচে, একটা মাল বাছলে নিচে আবার খালি ঘর */}
        <ProductPicker onPick={add} showCost placeholder={order ? t("কোন প্রোডাক্ট অর্ডার দেবেন? নাম বা কোড লিখুন") : t("কোন প্রোডাক্ট কিনলেন? নাম বা কোড লিখুন")} />
      </div>
      <div className="space-y-3 lg:sticky lg:top-4 lg:self-start">
        <div className="card space-y-3 p-4">
          <div className="label mb-0">{t("সাপ্লায়ার *")}</div>
          <PartyPicker type="supplier" value={d.party} onChange={(party) => up({ party })} />
          <div className="grid grid-cols-2 gap-2">
            {order ? (
              <label className="text-xs text-slate-500">
                {t("মাল আসার তারিখ")}
                <DateInput className="mt-1" value={d.dueDate ?? ""} min={d.date} onChange={(v) => up({ dueDate: v })} />
              </label>
            ) : (
              <input className="input" placeholder={t("সাপ্লায়ারের মেমো নং")} value={d.supplierBillNo} onChange={(e) => up({ supplierBillNo: e.target.value })} />
            )}
            <label className={order ? "text-xs text-slate-500" : ""}>
              {order && t("অর্ডারের তারিখ")}
              <DateInput className={order ? "mt-1" : ""} value={d.date} max={todayDhaka()} onChange={(v) => up({ date: v, dateTouched: true })} />
            </label>
          </div>
        </div>
        <div className="card space-y-2 p-4">
          <div className="flex justify-between"><span className="text-slate-600">{t("মোট")}</span><span>{tk(subtotal)}</span></div>
          <div className="flex items-center justify-between"><span className="text-slate-600">{t("ছাড়")}</span><input className="input h-9 w-28 text-right" inputMode="decimal" placeholder={t("০")} value={d.discount} onChange={(e) => up({ discount: e.target.value })} /></div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-xl font-bold"><span>{t("সর্বমোট")}</span><span>{tk(total)}</span></div>
          {adv > 0 && <div className="flex justify-between text-sm"><span className="text-slate-600">{t("অর্ডারের অগ্রিম থেকে")}</span><span>{tk(adv)}</span></div>}
          {order && <div className="text-sm text-slate-600">{t("অগ্রিম দিলে (ঐচ্ছিক)")}</div>}
          <div className="flex gap-2">
            <select className="input h-10 w-28" value={d.method} onChange={(e) => up({ method: e.target.value })}>
              {PAYMENT_METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            <input className="input h-10 text-right" inputMode="decimal" placeholder={order ? t("অগ্রিম কত দিলেন") : t("কত টাকা দিলেন")} value={d.paid} onChange={(e) => up({ paid: e.target.value })} />
            <button className="btn-secondary h-10 px-2 text-sm whitespace-nowrap" onClick={() => up({ paid: moneyInput(total - adv) })}>{t("পুরোটা")}</button>
          </div>
          {!order && due > 0 && <div className="flex justify-between rounded-lg bg-red-50 p-2 font-semibold text-red-700"><span>{t("দেনা থাকবে")}</span><span>{tk(due)}</span></div>}
          {order && <div className="flex justify-between text-sm"><span className="text-slate-600">{t("মাল এলে দিতে হবে")}</span><span>{tk(due)}</span></div>}
          {!order && d.party && due > 0 && <p className="text-xs text-slate-500">{t("সেভের পর")} {d.party.name}{t("-এর")} {balanceText(d.party.balance - due)}</p>}
        </div>
        <input className="input" placeholder={t("নোট (ঐচ্ছিক)")} value={d.note} onChange={(e) => up({ note: e.target.value })} />
        {state.kind === "error" && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {state.msg}
            {state.network && <div>{t("ড্রাফট রাখা আছে, আবার চেষ্টা করুন; দুইবার সেভ হবে না।")}</div>}
          </div>
        )}
        <button className="btn-primary w-full py-3" disabled={state.kind === "saving"} onClick={save}>
          {state.kind === "saving" ? t("সেভ হচ্ছে...") : state.kind === "error" ? t("আবার চেষ্টা") : order ? t("অর্ডার সেভ করুন") : t("কেনা সেভ করুন")}
        </button>
      </div>
    </div>
  );
}
