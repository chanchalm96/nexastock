"use client";

import { t } from "@/lib/i18n";
import { safe } from "@/lib/api-client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { parseMoney } from "@/lib/format";
import { PAYMENT_METHODS } from "@/lib/business-types";
import { adjustCashAction } from "../expenses/actions";

export function AdjustForm() {
  const router = useRouter();
  const [direction, setDirection] = useState<"in" | "out">("in");
  const [method, setMethod] = useState("cash");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="card space-y-3 p-4">
      <div className="font-semibold">{t("টাকা যোগ / তোলা")}</div>
      <p className="text-sm text-slate-500">{t("শুরুর নগদ, মালিক টাকা দিলেন বা তুললেন, বা গুনে পার্থক্য পেলে এখানে লিখুন।")}</p>
      <div className="grid grid-cols-2 gap-2">
        <button className={`rounded-lg border px-3 py-2 ${direction === "in" ? "border-brand-500 bg-brand-50 font-medium text-brand-700" : "border-slate-300"}`} onClick={() => setDirection("in")}>{t("যোগ")}</button>
        <button className={`rounded-lg border px-3 py-2 ${direction === "out" ? "border-red-400 bg-red-50 font-medium text-red-700" : "border-slate-300"}`} onClick={() => setDirection("out")}>{t("তোলা / কম")}</button>
      </div>
      <div className="flex gap-2">
        <select className="input w-32" value={method} onChange={(e) => setMethod(e.target.value)}>
          {PAYMENT_METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
        <input className="input" inputMode="decimal" placeholder={t("টাকা")} value={amount} onChange={(e) => setAmount(e.target.value)} />
      </div>
      <input className="input" placeholder={t("কারণ (যেমন: শুরুর নগদ, মালিক তুললেন)")} value={note} onChange={(e) => setNote(e.target.value)} />
      {msg && <p className={`text-sm ${msg.ok ? "text-brand-700" : "text-red-600"}`}>{msg.text}</p>}
      <button
        className="btn-primary w-full"
        disabled={pending || !parseMoney(amount)}
        onClick={() =>
          start(async () => {
            const r = await safe(adjustCashAction({ direction, method, amount: parseMoney(amount), note }));
            if (!r.ok) return setMsg({ ok: false, text: r.error });
            setMsg({ ok: true, text: t("সেভ হয়েছে") });
            setAmount("");
            setNote("");
            router.refresh();
          })
        }
      >
        {pending ? t("সেভ হচ্ছে...") : t("সেভ")}
      </button>
    </div>
  );
}
