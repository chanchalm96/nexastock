"use client";

import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import { waLink, waNumber } from "@/lib/wa";

// WhatsApp-এ পাঠানো, ফোনের "শেয়ার" (যেকোনো অ্যাপে) আর লিংক কপি
export function ShareButtons({ phone, text, url, title, label, compact }: { phone?: string | null; text: string; url?: string; title?: string; label?: string; compact?: boolean }) {
  const [canShare, setCanShare] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => setCanShare(typeof navigator !== "undefined" && !!navigator.share), []);
  const cls = compact ? "btn-secondary px-3 py-1 text-sm" : "btn-secondary";
  return (
    <>
      <a href={waLink(phone, text)} target="_blank" rel="noopener noreferrer" className={cls} title={waNumber(phone) ? undefined : t("নম্বর নেই, WhatsApp-এ কাকে পাঠাবেন বেছে নিন")}>
        <span aria-hidden className="text-green-600">●</span> {label ?? t("WhatsApp")}
      </a>
      {!compact && canShare && (
        <button type="button" className={cls} onClick={() => navigator.share({ title, text, url }).catch(() => {})}>
          {t("শেয়ার")}
        </button>
      )}
      {!compact && url && (
        <button
          type="button"
          className={cls}
          onClick={() => {
            navigator.clipboard?.writeText(url).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            });
          }}
        >
          {copied ? t("কপি হয়েছে") : t("লিংক কপি")}
        </button>
      )}
    </>
  );
}
