"use client";

import { t } from "@/lib/i18n";
import { useState } from "react";
import Link from "next/link";
import { ProductPicker, type PickedProduct } from "@/components/product-picker";
import { syncCatalog } from "@/lib/product-cache";
import { PartyPicker, type PickedParty } from "@/components/party-picker";
import { moneyInput, parseMoney, parseQty, qtyText, tk, toBn } from "@/lib/format";
import { postJson, uuid } from "@/lib/api-client";
import { PAYMENT_METHODS } from "@/lib/business-types";

type Line = { productId: string; name: string; stock: number; isService: boolean; qty: string; price: string };

export function PurchaseReturnForm() {
  const [clientKey, setClientKey] = useState(uuid);
  const [party, setParty] = useState<PickedParty | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [refundTouched, setRefundTouched] = useState(false);
  const [refundStr, setRefundStr] = useState("");
  const [method, setMethod] = useState("cash");
  const [note, setNote] = useState("");
  const [state, setState] = useState<{ kind: "idle" | "saving" } | { kind: "error"; msg: string } | { kind: "done"; no: number; total: number; refund: number }>({ kind: "idle" });

  const total = lines.reduce((s, l) => s + Math.round(parseQty(l.qty) * parseMoney(l.price)), 0);
  // সাপ্লায়ারের কাছে দেনা থাকলে আগে দেনা থেকে কাটো, বাকিটা নগদে ফেরত পাওয়া
  const payable = party ? Math.max(0, -party.balance) : 0;
  const autoRefund = Math.max(0, total - payable);
  const refund = Math.min(total, refundTouched ? parseMoney(refundStr) : autoRefund);
  const adjust = total - refund;
  const edit = (f: () => void) => {
    if (state.kind === "error") setState({ kind: "idle" });
    f();
  };

  function add(p: PickedProduct) {
    if (lines.some((l) => l.productId === p.id)) return;
    edit(() => setLines([...lines, { productId: p.id, name: p.name, stock: p.stock, isService: p.isService, qty: "1", price: moneyInput(p.purchasePrice ?? 0) }]));
  }

  async function save() {
    if (!party) return setState({ kind: "error", msg: t("কোন সাপ্লায়ারকে ফেরত দিচ্ছেন বেছে নিন") });
    if (!total) return setState({ kind: "error", msg: t("কতগুলো ফেরত যাচ্ছে আর দাম লিখুন") });
    setState({ kind: "saving" });
    const r = await postJson<{ id: string; returnNo: number; total: number; refund: number }>("/api/purchase-returns", {
      clientKey,
      partyId: party.id,
      items: lines.filter((l) => parseQty(l.qty) > 0).map((l) => ({ productId: l.productId, qty: parseQty(l.qty), price: parseMoney(l.price) })),
      refund,
      refundMethod: method,
      note,
    });
    if (!r.ok) return setState({ kind: "error", msg: r.network ? t("{0}। আবার চেষ্টা করুন, দুইবার সেভ হবে না।", r.error) : r.error });
    syncCatalog(true); // স্টক বদলেছে
    setState({ kind: "done", no: r.data.returnNo, total: r.data.total, refund: r.data.refund });
  }

  if (state.kind === "done") {
    return (
      <div className="card mx-auto max-w-md space-y-2 p-6 text-center">
        <div className="text-xl font-semibold text-brand-700">{t("কেনা ফেরত #")}{toBn(state.no)} {t("সেভ হয়েছে")}</div>
        <div>{t("মোট")} {tk(state.total)}</div>
        {state.refund > 0 && <div className="rounded-lg bg-brand-50 p-3 text-lg font-bold text-brand-700">{t("সাপ্লায়ার থেকে নিন")} {tk(state.refund)}</div>}
        {state.total - state.refund > 0 && <div className="text-slate-600">{t("সাপ্লায়ারের দেনা থেকে কাটা হয়েছে")} {tk(state.total - state.refund)}</div>}
        <div className="flex justify-center gap-2 pt-2">
          <Link href="/purchases/returns" className="btn-secondary">{t("ফেরতের তালিকা")}</Link>
          <button
            className="btn-primary"
            onClick={() => {
              setClientKey(uuid());
              setLines([]);
              setRefundTouched(false);
              setRefundStr("");
              setNote("");
              setState({ kind: "idle" });
            }}
          >
            {t("আরেকটা ফেরত")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid max-w-5xl gap-4 lg:grid-cols-[1fr_340px]">
      <div className="space-y-3">
        <ProductPicker onPick={add} showCost placeholder={t("কোন প্রোডাক্ট সাপ্লায়ারকে ফেরত দিচ্ছেন?")} />
        {lines.length > 0 && (
          <div className="card divide-y divide-slate-100">
            {lines.map((l, i) => {
              const over = !l.isService && parseQty(l.qty) > l.stock;
              return (
                <div key={l.productId} className="flex flex-wrap items-center gap-2 p-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{l.name}</div>
                    {!l.isService && <div className={`text-xs ${over ? "text-red-600" : "text-slate-500"}`}>{t("স্টকে আছে")} {qtyText(l.stock)}</div>}
                  </div>
                  <input className="input h-9 w-20 text-center" inputMode="decimal" value={l.qty} onChange={(e) => edit(() => setLines(lines.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x))))} />
                  <input className="input h-9 w-24" inputMode="decimal" aria-label={t("ফেরতের দাম")} value={l.price} onChange={(e) => edit(() => setLines(lines.map((x, j) => (j === i ? { ...x, price: e.target.value } : x))))} />
                  <div className="w-24 text-right font-medium">{tk(Math.round(parseQty(l.qty) * parseMoney(l.price)))}</div>
                  <button className="text-slate-400" onClick={() => setLines(lines.filter((_, j) => j !== i))}>✕</button>
                </div>
              );
            })}
          </div>
        )}
        <p className="text-xs text-slate-500">{t("দাম নিজে থেকে গড় কেনা দাম বসে, সাপ্লায়ার যে দামে ফেরত নিচ্ছে সেটা লিখে দিন।")}</p>
      </div>
      <div className="space-y-3">
        <div className="card space-y-2 p-4">
          <div className="label mb-0">{t("সাপ্লায়ার")}</div>
          <PartyPicker type="supplier" value={party} onChange={(p) => edit(() => setParty(p))} placeholder={t("সাপ্লায়ার খুঁজুন")} />
          {party && payable > 0 && <div className="text-sm text-slate-600">{t("তাকে দেনা আছে")} {tk(payable)}</div>}
        </div>
        <div className="card space-y-2 p-4">
          <div className="flex justify-between text-lg font-bold"><span>{t("ফেরতের মোট")}</span><span>{tk(total)}</span></div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600">{t("নগদে ফেরত পেলাম")}</span>
            <div className="flex gap-1">
              <select className="input h-9 w-24" value={method} onChange={(e) => setMethod(e.target.value)}>
                {PAYMENT_METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
              <input
                className="input h-9 w-24 text-right"
                inputMode="decimal"
                value={refundTouched ? refundStr : moneyInput(autoRefund)}
                onChange={(e) => {
                  setRefundTouched(true);
                  setRefundStr(e.target.value);
                }}
              />
            </div>
          </div>
          {adjust > 0 && <div className="flex justify-between text-sm"><span className="text-slate-600">{t("দেনা থেকে কাটা")}</span><span>{tk(adjust)}</span></div>}
          <input className="input" placeholder={t("নোট (ঐচ্ছিক)")} value={note} onChange={(e) => setNote(e.target.value)} />
          {state.kind === "error" && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{state.msg}</p>}
          <button className="btn-primary w-full py-3" disabled={state.kind === "saving"} onClick={save}>
            {state.kind === "saving" ? t("সেভ হচ্ছে...") : t("ফেরত সেভ করুন")}
          </button>
        </div>
      </div>
    </div>
  );
}
