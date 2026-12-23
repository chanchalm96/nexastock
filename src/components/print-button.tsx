"use client";

import { t } from "@/lib/i18n";
export function PrintButton({ label = t("🖨 প্রিন্ট") }: { label?: string }) {
  return <button className="btn-secondary no-print" onClick={() => window.print()}>{label}</button>;
}
