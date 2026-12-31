"use client";

import { t } from "@/lib/i18n";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

const SIZES = [
  ["58mm", "৫৮ মিমি"],
  ["80mm", "৮০ মিমি"],
  ["a5", "A5"],
  ["a4", "A4"],
] as const;

export function AutoPrint({ auto, size }: { auto: boolean; size?: string }) {
  const path = usePathname();
  useEffect(() => {
    if (auto) setTimeout(() => window.print(), 300);
  }, [auto]);
  return (
    <div className="no-print mb-4 flex flex-col items-center gap-2">
      <div className="flex justify-center gap-2">
        <button className="btn-primary" onClick={() => window.print()}>{t("🖨 প্রিন্ট করুন")}</button>
        <button className="btn-secondary" onClick={() => window.close()}>{t("জানালা বন্ধ করুন")}</button>
      </div>
      {size && (
        <div className="flex items-center gap-1 text-sm">
          <span className="text-slate-500">{t("কাগজ:")}</span>
          {SIZES.map(([id, label]) => (
            <a key={id} href={`${path}?size=${id}`} className={`rounded-md px-2 py-1 ${size === id ? "bg-ink-900 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>
              {t(label)}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
