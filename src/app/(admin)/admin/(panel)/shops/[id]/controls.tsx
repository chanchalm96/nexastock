"use client";

import { t } from "@/lib/i18n";
import { safe } from "@/lib/api-client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { adminNoteAction, extendTrialAction, suspendShopAction } from "../../../actions";

export function ExtendTrial({ shopId }: { shopId: string }) {
  const router = useRouter();
  const [days, setDays] = useState("7");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input className="input w-20" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} aria-label={t("দিন")} />
      <span className="text-sm text-slate-600">{t("দিন")}</span>
      <button
        className="btn-secondary"
        disabled={pending}
        onClick={() => start(async () => {
          setMsg(null);
          const r = await safe(extendTrialAction(shopId, Number(days)));
          setMsg(r.ok ? t("ট্রায়াল বেড়েছে") : r.error);
          if (r.ok) router.refresh();
        })}
      >{t("ট্রায়াল বাড়ান")}</button>
      {msg && <span className="text-sm text-slate-600">{msg}</span>}
    </div>
  );
}

export function SuspendToggle({ shopId, suspended }: { shopId: string; suspended: boolean }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const go = () => start(async () => {
    const r = await safe(suspendShopAction(shopId, !suspended));
    setConfirm(false);
    if (!r.ok) return setMsg(r.error);
    router.refresh();
  });
  if (suspended) {
    return <button className="btn-primary" disabled={pending} onClick={go}>{t("দোকান আবার চালু করুন")}</button>;
  }
  return confirm ? (
    <div className="space-y-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
      <p>{t("দোকানের সবাই সাথে সাথে লগআউট হবে, আবার চালু না করা পর্যন্ত লগইন হবে না। ডাটা মুছবে না।")}</p>
      <div className="flex gap-2">
        <button className="btn-danger" disabled={pending} onClick={go}>{t("হ্যাঁ, বন্ধ করুন")}</button>
        <button className="btn-secondary" onClick={() => setConfirm(false)}>{t("থাক")}</button>
      </div>
      {msg && <p>{msg}</p>}
    </div>
  ) : (
    <button className="btn-secondary text-rose-600" onClick={() => setConfirm(true)}>{t("দোকান বন্ধ করুন")}</button>
  );
}

export function AdminNote({ shopId, note }: { shopId: string; note: string }) {
  const [text, setText] = useState(note);
  const [saved, setSaved] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <textarea className="input min-h-24" value={text} onChange={(e) => { setText(e.target.value); setSaved(null); }} placeholder={t("যেমন: ফোনে কথা হয়েছে, মাসের শেষে টাকা দেবে")} maxLength={1000} />
      <div className="flex items-center gap-2">
        <button className="btn-secondary" disabled={pending} onClick={() => start(async () => {
          const r = await safe(adminNoteAction(shopId, text));
          setSaved(r.ok ? t("সেভ হয়েছে") : r.error);
        })}>{t("নোট সেভ করুন")}</button>
        {saved && <span className="text-sm text-slate-600">{saved}</span>}
      </div>
    </div>
  );
}
