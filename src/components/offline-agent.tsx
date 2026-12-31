"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import { toBn } from "@/lib/format";
import { flushOutbox, onOutboxChange, outboxList } from "@/lib/outbox";
import { syncCatalog } from "@/lib/product-cache";
import { syncParties } from "@/lib/party-cache";

// সব পাতায় চলে: সার্ভিস ওয়ার্কার চালু করা, জমা বিক্রি নেট এলে পাঠানো, আর কয়টা জমা আছে দেখানো
export function OfflineAgent() {
  const [waiting, setWaiting] = useState(0);
  const [failed, setFailed] = useState(0);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const count = () => {
      const l = outboxList();
      setWaiting(l.filter((s) => s.status === "waiting").length);
      setFailed(l.filter((s) => s.status === "failed").length);
    };
    const tryAll = () => {
      if (!navigator.onLine) return;
      if (outboxList().some((s) => s.status === "waiting")) flushOutbox();
    };
    const goOnline = () => {
      setOnline(true);
      tryAll();
      syncCatalog();
      syncParties();
    };
    const goOffline = () => setOnline(false);
    setOnline(navigator.onLine);
    count();
    tryAll();
    syncParties();
    const off = onOutboxChange(count);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    const vis = () => document.visibilityState === "visible" && tryAll();
    document.addEventListener("visibilitychange", vis);
    const timer = setInterval(tryAll, 30000);
    return () => {
      off();
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
      document.removeEventListener("visibilitychange", vis);
      clearInterval(timer);
    };
  }, []);

  if (!waiting && !failed && online) return null;
  return (
    <div className="no-print fixed inset-x-0 bottom-[4.5rem] z-30 flex justify-center px-3 lg:bottom-4 lg:left-64">
      <Link
        href="/sales/pending"
        className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium shadow-lg ${failed ? "bg-red-600 text-white" : !online ? "bg-slate-800 text-white" : "bg-amber-500 text-ink-900"}`}
      >
        {!online && <span>{t("নেট নেই")}</span>}
        {waiting > 0 && <span>{!online && "· "}{t("{0}টা বিক্রি নেট এলে যাবে", toBn(waiting))}</span>}
        {failed > 0 && <span>{(waiting > 0 || !online) && "· "}{t("{0}টা আটকে আছে", toBn(failed))}</span>}
      </Link>
    </div>
  );
}
