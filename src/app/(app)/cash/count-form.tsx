"use client";

import { t } from "@/lib/i18n";
import { safe } from "@/lib/api-client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { parseMoney, tk } from "@/lib/format";
import { cashCountAction } from "../expenses/actions";

// দিনশেষে ক্যাশ ড্রয়ার গুনে মেলানো: হিসাবে কত, গুনে কত, পার্থক্য
export function CountForm({ expected }: { expected: number }) {
  const router = useRouter();
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [adjust, setAdjust] = useState(true);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const c = counted.trim() ? parseMoney(counted) : null;
  const diff = c === null ? null : c - expected;
  return (
    <div className="card space-y-3 p-4">
      <div className="font-semibold">{t("দিনশেষে নগদ মেলানো")}</div>
      <div className="flex justify-between text-sm"><span className="text-slate-600">{t("হিসাবে থাকার কথা")}</span><span className="money font-semibold">{tk(expected)}</span></div>
      <input className="input text-lg" inputMode="decimal" placeholder={t("গুনে কত পেলেন")} value={counted} onChange={(e) => setCounted(e.target.value)} />
      {diff !== null && (
        <div className={`rounded-lg p-2 text-sm font-medium ${diff === 0 ? "bg-brand-50 text-brand-700" : diff > 0 ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-700"}`}>
          {diff === 0 ? t("মিলে গেছে ✓") : diff > 0 ? t("{0} বেশি আছে", tk(diff)) : t("{0} কম আছে", tk(-diff))}
        </div>
      )}
      {diff !== null && diff !== 0 && (
        <>
          <input className="input" placeholder={t("কারণ জানা থাকলে লিখুন (ঐচ্ছিক)")} value={note} onChange={(e) => setNote(e.target.value)} />
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={adjust} onChange={(e) => setAdjust(e.target.checked)} />
            <span>{t("পার্থক্যটা হিসাবে বসিয়ে দিন, যাতে হাতে নগদ গোনা টাকার সমান হয়")}</span>
          </label>
        </>
      )}
      {msg && <p className={`text-sm ${msg.ok ? "text-brand-700" : "text-red-600"}`}>{msg.text}</p>}
      <button
        className="btn-primary w-full"
        disabled={pending || c === null}
        onClick={() =>
          start(async () => {
            const r = await safe(cashCountAction({ counted: c ?? 0, note, adjust }));
            if (!r.ok) return setMsg({ ok: false, text: r.error });
            setMsg({ ok: true, text: t("গোনা সেভ হয়েছে") });
            setCounted("");
            setNote("");
            router.refresh();
          })
        }
      >
        {pending ? t("সেভ হচ্ছে...") : t("গোনা সেভ করুন")}
      </button>
    </div>
  );
}
