"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { t } from "@/lib/i18n";
import { useDismiss } from "./use-dismiss";

// রিকভারি কোড না থাকলে শুভেচ্ছার পাশে ছোট সতর্কতা; চাপলে বার্তা, বাইরে চাপলে বন্ধ
export function RecoveryHint() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(box, open, close);
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex h-10 w-10 items-center justify-center rounded-xl text-amber-500 hover:bg-amber-50" aria-label={t("রিকভারি কোড নেই")} aria-expanded={open} title={t("রিকভারি কোড নেই")}>
        <AlertTriangle className="h-6 w-6" />
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 shadow-lg">
          {t("পাসওয়ার্ড ভুলে গেলে নিজে ফেরত পেতে একটা রিকভারি কোড বানিয়ে লিখে রাখুন।")} <Link href="/account" onClick={close} className="font-medium underline">{t("এখনই বানান")}</Link>
        </div>
      )}
    </div>
  );
}
