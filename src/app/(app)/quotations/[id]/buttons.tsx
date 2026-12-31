"use client";

import { t } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { safe, uuid } from "@/lib/api-client";
import { moneyInput, qtyText, todayDhaka } from "@/lib/format";
import { cancelQuotationAction } from "../actions";

export type ConvertLine = {
  productId: string;
  name: string;
  code: string | null;
  unit: string;
  stock: number;
  isService: boolean;
  qty: number;
  price: number;
  discount: number;
  retail: number;
  wholesale: number | null;
};

// কোটেশনের লাইনগুলো বিক্রির ড্রাফট হিসেবে বসিয়ে বিক্রির পাতায় নিয়ে যায়; সেভ হয় সেখানেই
export function QuoteButtons({ id, quoteNo, open, saleKey, lines, party, customerName, discount, delivery, note }: {
  id: string;
  quoteNo: number;
  open: boolean;
  saleKey: string;
  lines: ConvertLine[];
  party: { id: string; name: string; phone: string | null; balance: number; type: string } | null;
  customerName: string | null;
  discount: number;
  delivery: number;
  note: string | null;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function toSale() {
    try {
      const old = localStorage.getItem(saleKey);
      if (old && JSON.parse(old)?.lines?.length && !window.confirm(t("বিক্রির পাতায় একটা অসম্পূর্ণ বিক্রি আছে। সেটা মুছে এই কোটেশন বসাবেন?"))) return;
      localStorage.setItem(
        saleKey,
        JSON.stringify({
          v: 1,
          clientKey: uuid(),
          date: todayDhaka(),
          lines: lines.map((l) => ({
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
          })),
          party,
          customerName: customerName ?? "",
          discount: discount ? moneyInput(discount) : "",
          discountPct: false,
          delivery: delivery ? moneyInput(delivery) : "",
          payments: [{ method: "cash", amount: "" }],
          paidTouched: false,
          note: note ?? "",
          quotationId: id,
          quoteNo,
          updatedAt: Date.now(),
        }),
      );
    } catch {
      return setError(t("এই ব্রাউজারে ড্রাফট রাখা গেল না"));
    }
    router.push("/sales/new");
  }

  function cancel() {
    if (!window.confirm(t("কোটেশন #{0} বাতিল করবেন?", quoteNo))) return;
    setError(null);
    start(async () => {
      const r = await safe(cancelQuotationAction(id));
      if (!r.ok) return setError(r.error);
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <a href={`/quotations/${id}/print`} target="_blank" className="btn-secondary">{t("🖨 প্রিন্ট")}</a>
        {open && <button className="btn-primary" onClick={toSale}>{t("বিক্রিতে নিন")}</button>}
        {open && <button className="btn-secondary text-red-600" disabled={pending} onClick={cancel}>{t("বাতিল করুন")}</button>}
      </div>
      {error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}
