"use client";

import { setClientLang, type Lang } from "@/lib/i18n";

// ব্রাউজারে ভাষা ঠিক করে দেয় (প্রথম রেন্ডারের আগেই, তাই সব ক্লায়েন্ট কম্পোনেন্ট একই ভাষা পায়)
export function I18nProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  setClientLang(lang);
  return <>{children}</>;
}
