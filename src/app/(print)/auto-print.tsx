"use client";

import { t } from "@/lib/i18n";
import { useEffect } from "react";

export function AutoPrint({ auto }: { auto: boolean }) {
  useEffect(() => {
    if (auto) setTimeout(() => window.print(), 300);
  }, [auto]);
  return (
    <div className="no-print mb-4 flex justify-center gap-2">
      <button className="btn-primary" onClick={() => window.print()}>{t("🖨 প্রিন্ট করুন")}</button>
      <button className="btn-secondary" onClick={() => window.close()}>{t("বন্ধ করুন")}</button>
    </div>
  );
}
