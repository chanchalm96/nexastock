"use client";

import { t } from "@/lib/i18n";
import { safe } from "@/lib/api-client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addDays, dateText, todayDhaka } from "@/lib/format";
import { DateInput } from "@/components/date-input";
import { setPromiseDateAction } from "../actions";

// কাস্টমার কবে বাকি দেবে বলেছে: সেদিন খবরের ঘণ্টায় মনে করাবে
export function PromiseForm({ partyId, current }: { partyId: string; current: string | null }) {
  const router = useRouter();
  const [date, setDate] = useState(current ?? addDays(todayDhaka(), 7));
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const save = (d: string | null) =>
    start(async () => {
      const r = await safe(setPromiseDateAction(partyId, d));
      if (!r.ok) return setErr(r.error);
      setErr("");
      router.refresh();
    });
  const late = current && current < todayDhaka();
  return (
    <div className="card space-y-2 p-4">
      <div className="font-semibold">{t("বাকি দেওয়ার তারিখ")}</div>
      {current ? (
        <p className={`text-sm ${late ? "text-red-600" : "text-slate-600"}`}>
          {late ? t("{0} তারিখে দেওয়ার কথা ছিল", dateText(current)) : t("{0} তারিখে দেবেন বলেছেন", dateText(current))}
        </p>
      ) : (
        <p className="text-sm text-slate-500">{t("কবে দেবেন বললে তারিখটা লিখে রাখুন, সেদিন মনে করিয়ে দেব।")}</p>
      )}
      <div className="flex gap-2">
        <DateInput name="promise" value={date} onChange={setDate} />
        <button className="btn-secondary shrink-0" disabled={pending} onClick={() => save(date)}>{t("সেভ")}</button>
        {current && <button className="btn-secondary shrink-0" disabled={pending} onClick={() => save(null)}>{t("মুছুন")}</button>}
      </div>
      {err && <p className="text-sm text-red-600">{err}</p>}
    </div>
  );
}
