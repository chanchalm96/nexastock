"use client";

import { t } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { safe, uuid } from "@/lib/api-client";
import { moneyInput, qtyText, tk, todayDhaka } from "@/lib/format";
import { PAYMENT_METHODS } from "@/lib/business-types";
import { cancelOrderAction } from "../actions";

export type OrderLine = {
  productId: string;
  name: string;
  code: string | null;
  unit: string;
  stock: number;
  isService: boolean;
  qty: number; // বাকি পরিমাণ
  price: number;
  discount: number;
  retail: number;
  wholesale: number | null;
  salePrice: number;
};

type Party = { id: string; name: string; phone: string | null; balance: number; type: string } | null;

// অর্ডারের বাকি মাল বিক্রি/কেনার ড্রাফটে বসিয়ে সেই পাতায় নেওয়া; সেভ হয় সেখানেই
export function OrderButtons(p: {
  id: string;
  kind: "sale" | "purchase";
  orderNo: number;
  open: boolean;
  draftKey: string;
  lines: OrderLine[];
  party: Party;
  customerName: string | null;
  advanceLeft: number;
  advanceMethod: string | null;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [cancelling, setCancelling] = useState(false);
  const [refund, setRefund] = useState(true);
  const [method, setMethod] = useState(p.advanceMethod ?? "cash");

  function convert() {
    try {
      const old = localStorage.getItem(p.draftKey);
      if (old && JSON.parse(old)?.lines?.length && !window.confirm(p.kind === "sale" ? t("বিক্রির পাতায় একটা অসম্পূর্ণ বিক্রি আছে। সেটা মুছে এই অর্ডার বসাবেন?") : t("কেনার পাতায় একটা অসম্পূর্ণ কেনা আছে। সেটা মুছে এই অর্ডার বসাবেন?"))) return;
      const draft =
        p.kind === "sale"
          ? {
              v: 1,
              clientKey: uuid(),
              date: todayDhaka(),
              lines: p.lines.map((l) => ({
                productId: l.productId,
                name: l.name,
                code: l.code,
                unit: l.unit,
                stock: l.stock,
                isService: l.isService,
                qty: qtyText(l.qty, false),
                price: moneyInput(l.price),
                discount: l.discount ? moneyInput(l.discount) : "",
                retail: l.retail,
                wholesale: l.wholesale,
                discTouched: true,
              })),
              party: p.party,
              customerName: p.customerName ?? "",
              discount: "",
              discountPct: false,
              delivery: "",
              payments: [{ method: "cash", amount: "" }],
              paidTouched: false,
              note: "",
              salesOrderId: p.id,
              orderNo: p.orderNo,
              advanceAvail: p.advanceLeft,
              updatedAt: Date.now(),
            }
          : {
              v: 1,
              clientKey: uuid(),
              date: todayDhaka(),
              party: p.party,
              supplierBillNo: "",
              lines: p.lines.map((l) => ({
                productId: l.productId,
                name: l.name,
                unit: l.unit,
                qty: qtyText(l.qty, false),
                price: moneyInput(l.price),
                salePrice: moneyInput(l.salePrice),
                oldSale: l.salePrice,
              })),
              discount: "",
              method: "cash",
              paid: "",
              note: "",
              purchaseOrderId: p.id,
              orderNo: p.orderNo,
              advanceAvail: p.advanceLeft,
            };
      localStorage.setItem(p.draftKey, JSON.stringify(draft));
    } catch {
      return setError(t("এই ব্রাউজারে ড্রাফট রাখা গেল না"));
    }
    router.push(p.kind === "sale" ? "/sales/new" : "/purchases/new");
  }

  function cancel() {
    setError(null);
    start(async () => {
      const r = await safe(cancelOrderAction(p.id, p.advanceLeft > 0 && refund ? method : null));
      if (!r.ok) return setError(r.error);
      setCancelling(false);
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {p.open && p.lines.length > 0 && (
          <button className="btn-primary" onClick={convert}>{p.kind === "sale" ? t("মাল দিন: বিক্রিতে নিন") : t("মাল এসেছে: কেনায় নিন")}</button>
        )}
        {p.open && !cancelling && <button className="btn-secondary text-red-600" onClick={() => setCancelling(true)}>{t("অর্ডার বাতিল")}</button>}
      </div>
      {cancelling && (
        <div className="card space-y-3 border-red-200 p-4">
          <div className="font-medium">{t("অর্ডার #{0} বাতিল করবেন? বাকি মাল আর দেওয়া বা আনা হবে না।", p.orderNo)}</div>
          {p.advanceLeft > 0 && (
            <div className="space-y-2 text-sm">
              <label className="flex items-center gap-2">
                <input type="radio" checked={refund} onChange={() => setRefund(true)} />
                {p.kind === "sale" ? t("অগ্রিম {0} কাস্টমারকে ফেরত দিলাম", tk(p.advanceLeft)) : t("অগ্রিম {0} সাপ্লায়ার ফেরত দিয়েছে", tk(p.advanceLeft))}
              </label>
              {refund && (
                <select className="input ml-6 w-40" value={method} onChange={(e) => setMethod(e.target.value)}>
                  {PAYMENT_METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                </select>
              )}
              <label className="flex items-center gap-2">
                <input type="radio" checked={!refund} onChange={() => setRefund(false)} />
                {t("ফেরত দিইনি, তার খাতায় জমা থাকুক")}
              </label>
            </div>
          )}
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={() => setCancelling(false)}>{t("থাক")}</button>
            <button className="btn-primary bg-red-600 text-white hover:bg-red-700" disabled={pending} onClick={cancel}>{pending ? t("হচ্ছে...") : t("বাতিল করুন")}</button>
          </div>
        </div>
      )}
      {error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}
