"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import { tk, toBn } from "@/lib/format";
import { flushOutbox, onOutboxChange, outboxList, removeFromOutbox, reopenInSaleScreen, retryOutbox, type OutboxSale } from "@/lib/outbox";

function timeText(iso: string) {
  try {
    return new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "2-digit", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
  } catch {
    return iso;
  }
}

export function PendingList() {
  const [list, setList] = useState<OutboxSale[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    const load = () => setList(outboxList());
    load();
    return onOutboxChange(load);
  }, []);

  if (list === null) return null;
  if (!list.length)
    return (
      <div className="card p-8 text-center text-slate-500">
        {t("জমা থাকা কোনো বিক্রি নেই, সব সার্ভারে চলে গেছে।")}{" "}
        <Link href="/sales" className="text-brand-700 underline">{t("বিক্রির তালিকা")}</Link>
      </div>
    );

  const waiting = list.filter((s) => s.status === "waiting").length;
  return (
    <div className="space-y-3">
      {waiting > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          <span>{t("{0}টা বিক্রি নেট এলে নিজে থেকে যাবে। বিল নম্বর তখন বসবে।", toBn(waiting))}</span>
          <button
            className="btn-secondary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await flushOutbox();
              setBusy(false);
            }}
          >
            {busy ? t("পাঠানো হচ্ছে...") : t("এখনই পাঠান")}
          </button>
        </div>
      )}
      {list.map((s) => (
        <div key={s.clientKey} className={`card p-3 ${s.status === "failed" ? "border-red-300" : ""}`}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="font-medium">{s.partyName ?? t("নগদ বিক্রি")}</div>
              <div className="text-xs text-slate-500">{timeText(s.createdAt)} · {t("{0}টা মাল", toBn(s.names.length))}</div>
              <div className="text-xs text-slate-500">{s.names.map((n, i) => `${n} × ${toBn(Number(s.body.items[i]?.qty ?? 0))}`).join(", ")}</div>
            </div>
            <div className="shrink-0 text-right">
              <div className="font-semibold">{tk(s.total)}</div>
              {s.due > 0 && <div className="text-xs text-red-600">{t("বাকি")} {tk(s.due)}</div>}
            </div>
          </div>
          {s.status === "failed" ? (
            <div className="mt-2 space-y-2">
              <p className="rounded bg-red-50 p-2 text-sm text-red-700">{t("সার্ভার নেয়নি:")} {s.error}</p>
              {note === s.clientKey && <p className="text-sm text-amber-700">{t("বিক্রির পাতায় একটা অসম্পূর্ণ বিক্রি আছে। আগে সেটা সেভ করুন বা মুছুন।")}</p>}
              <div className="flex flex-wrap gap-2">
                {!!s.draft && (
                  <button
                    className="btn-primary"
                    onClick={() => {
                      if (reopenInSaleScreen(s.clientKey)) window.location.href = "/sales/new";
                      else setNote(s.clientKey);
                    }}
                  >
                    {t("বিক্রির পাতায় খুলে ঠিক করুন")}
                  </button>
                )}
                <button className="btn-secondary" onClick={() => retryOutbox(s.clientKey)}>{t("আবার চেষ্টা")}</button>
                {confirm === s.clientKey ? (
                  <>
                    <span className="self-center text-sm text-slate-600">{t("বিক্রিটা মুছে যাবে, স্টক বা টাকায় কিছু লেখা হবে না।")}</span>
                    <button className="btn-secondary border-red-300 text-red-700" onClick={() => removeFromOutbox(s.clientKey)}>{t("হ্যাঁ, মুছুন")}</button>
                    <button className="btn-secondary" onClick={() => setConfirm(null)}>{t("না")}</button>
                  </>
                ) : (
                  <button className="btn-secondary" onClick={() => setConfirm(s.clientKey)}>{t("মুছুন")}</button>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-1 text-xs text-amber-700">{t("নেট এলে যাবে")}</div>
          )}
        </div>
      ))}
    </div>
  );
}
