"use client";

import { t } from "@/lib/i18n";
import { useState } from "react";
import Link from "next/link";
import { ProductPicker, type PickedProduct } from "@/components/product-picker";
import { syncCatalog } from "@/lib/product-cache";
import { PartyPicker, balanceText, type PickedParty } from "@/components/party-picker";
import { moneyInput, parseMoney, parseQty, qtyText, tk, toBn, todayDhaka } from "@/lib/format";
import { postJson, uuid } from "@/lib/api-client";
import { PAYMENT_METHODS } from "@/lib/business-types";

export type SaleForReturn = {
  id: string;
  invoiceNo: number;
  party: PickedParty | null;
  items: { saleItemId: string; productId: string; name: string; unit: string | null; left: number; price: number }[];
};

type Line = { productId: string; saleItemId?: string; name: string; max?: number; qty: string; price: string };

export function ReturnForm({ sale }: { sale: SaleForReturn | null }) {
  const [clientKey] = useState(uuid);
  const [party, setParty] = useState<PickedParty | null>(sale?.party ?? null);
  const [lines, setLines] = useState<Line[]>(
    sale ? sale.items.map((i) => ({ productId: i.productId, saleItemId: i.saleItemId, name: i.name, max: i.left, qty: "", price: moneyInput(i.price) })) : [],
  );
  const [refundTouched, setRefundTouched] = useState(false);
  const [refundStr, setRefundStr] = useState("");
  const [method, setMethod] = useState("cash");
  const [note, setNote] = useState("");
  const [state, setState] = useState<{ kind: "idle" | "saving" } | { kind: "error"; msg: string } | { kind: "done"; no: number; total: number; refund: number }>({ kind: "idle" });

  const total = lines.reduce((s, l) => s + Math.round(parseQty(l.qty) * parseMoney(l.price)), 0);
  // কাস্টমারের বাকি থাকলে আগে বাকি থেকে কাটো, বাকিটা নগদ ফেরত
  const autoRefund = party ? Math.max(0, total - Math.max(0, party.balance)) : total;
  const refund = Math.min(total, refundTouched ? parseMoney(refundStr) : autoRefund);
  const adjust = total - refund;

  function add(p: PickedProduct) {
    if (lines.some((l) => l.productId === p.id)) return;
    setLines([...lines, { productId: p.id, name: p.name, qty: "1", price: moneyInput(p.salePrice) }]);
  }

  async function save() {
    if (!total) return setState({ kind: "error", msg: t("কতগুলো ফেরত হচ্ছে লিখুন") });
    if (adjust > 0 && !party) return setState({ kind: "error", msg: t("কাস্টমার ছাড়া পুরো টাকা নগদে ফেরত দিতে হবে") });
    setState({ kind: "saving" });
    const r = await postJson<{ id: string; returnNo: number; total: number; refund: number }>("/api/returns", {
      clientKey,
      date: todayDhaka(),
      saleId: sale?.id ?? null,
      partyId: party?.id ?? null,
      items: lines.filter((l) => parseQty(l.qty) > 0).map((l) => ({ productId: l.productId, saleItemId: l.saleItemId ?? null, qty: parseQty(l.qty), price: parseMoney(l.price) })),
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
        <div className="text-xl font-semibold text-brand-700">{t("ফেরত #")}{toBn(state.no)} {t("সেভ হয়েছে")}</div>
        <div>{t("মোট")} {tk(state.total)}</div>
        {state.refund > 0 && <div className="rounded-lg bg-amber-50 p-3 text-xl font-bold text-amber-700">{t("কাস্টমারকে দিন")} {tk(state.refund)}</div>}
        {state.total - state.refund > 0 && <div className="text-slate-600">{t("বাকি থেকে কাটা হয়েছে")} {tk(state.total - state.refund)}</div>}
        <div className="flex justify-center gap-2 pt-2">
          <Link href="/returns" className="btn-secondary">{t("ফেরতের তালিকা")}</Link>
          <Link href="/sales/new" className="btn-primary">{t("নতুন বিক্রি")}</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid max-w-5xl gap-4 lg:grid-cols-[1fr_340px]">
      <div className="space-y-3">
        {sale ? (
          <p className="text-sm text-slate-600">{t("ইনভয়েস #")}{toBn(sale.invoiceNo)}{t("-এর যে মাল ফেরত আসছে তার পরিমাণ লিখুন।")}</p>
        ) : (
          <ProductPicker onPick={add} placeholder={t("কোন প্রোডাক্ট ফেরত আসছে?")} />
        )}
        {lines.length > 0 && (
          <div className="card divide-y divide-slate-100">
            {lines.map((l, i) => (
              <div key={l.productId + (l.saleItemId ?? "")} className="flex flex-wrap items-center gap-2 p-3">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{l.name}</div>
                  {l.max !== undefined && <div className="text-xs text-slate-500">{t("সর্বোচ্চ")} {qtyText(l.max)}{t("টা ফেরত নেওয়া যায় · দাম")} {tk(parseMoney(l.price))}</div>}
                </div>
                <input className="input h-9 w-20 text-center" inputMode="decimal" placeholder={t("০")} value={l.qty} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} />
                {l.max === undefined && (
                  <input className="input h-9 w-24" inputMode="decimal" value={l.price} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} />
                )}
                <div className="w-24 text-right font-medium">{tk(Math.round(parseQty(l.qty) * parseMoney(l.price)))}</div>
                {!sale && <button className="text-slate-400" onClick={() => setLines(lines.filter((_, j) => j !== i))}>✕</button>}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="space-y-3">
        <div className="card space-y-3 p-4">
          <div className="label mb-0">{t("কাস্টমার")}</div>
          {sale ? (
            <div>{party ? `${party.name} · ${balanceText(party.balance)}` : t("নগদ বিক্রি")}</div>
          ) : (
            <PartyPicker type="customer" value={party} onChange={setParty} placeholder={t("কাস্টমার (ঐচ্ছিক)")} />
          )}
        </div>
        <div className="card space-y-2 p-4">
          <div className="flex justify-between text-lg font-bold"><span>{t("ফেরতের মোট")}</span><span>{tk(total)}</span></div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600">{t("নগদ ফেরত")}</span>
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
          {adjust > 0 && <div className="flex justify-between text-sm"><span className="text-slate-600">{t("বাকি থেকে কাটা")}</span><span>{tk(adjust)}</span></div>}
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
