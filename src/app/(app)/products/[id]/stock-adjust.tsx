"use client";

import { t } from "@/lib/i18n";
import { safe } from "@/lib/api-client";
import { useState, useTransition } from "react";
import { parseQty, qtyText } from "@/lib/format";
import { adjustStockAction, setActiveAction } from "../actions";

export function StockAdjust({ id, stock, unit }: { id: string; stock: number; unit: string }) {
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="card space-y-3 p-4">
      <div className="font-semibold">{t("স্টক ঠিক করুন")}</div>
      <p className="text-sm text-slate-500">{t("গুনে দেখে আসলে কতগুলো আছে সেটা লিখুন। এখন খাতায় আছে")} {qtyText(stock)} {unit}।</p>
      <div className="flex gap-2">
        <input className="input" inputMode="decimal" placeholder={t("আসল সংখ্যা")} value={value} onChange={(e) => setValue(e.target.value)} />
        <input className="input" placeholder={t("কারণ (নষ্ট, হারানো...)")} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      {msg && <p className={`text-sm ${msg.ok ? "text-brand-700" : "text-red-600"}`}>{msg.text}</p>}
      <button
        className="btn-secondary"
        disabled={pending || value.trim() === ""}
        onClick={() =>
          start(async () => {
            const r = await safe(adjustStockAction(id, parseQty(value), note));
            setMsg(r.ok ? { ok: true, text: t("স্টক ঠিক করা হয়েছে") } : { ok: false, text: r.error });
            if (r.ok) {
              setValue("");
              setNote("");
            }
          })
        }
      >
        {pending ? t("সেভ হচ্ছে...") : t("স্টক সেভ")}
      </button>
    </div>
  );
}

export function ActiveToggle({ id, active }: { id: string; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      className={active ? "btn-secondary text-red-600" : "btn-secondary"}
      disabled={pending}
      onClick={() => {
        if (active && !confirm(t("প্রোডাক্টটা তালিকা থেকে লুকানো হবে। আগের বিক্রির হিসাব থেকে যাবে। ঠিক আছে?"))) return;
        start(async () => {
          await safe(setActiveAction(id, !active));
          location.reload();
        });
      }}
    >
      {active ? t("তালিকা থেকে লুকান") : t("আবার চালু করুন")}
    </button>
  );
}
