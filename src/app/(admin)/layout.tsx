import type { Metadata } from "next";
import { initLang } from "@/lib/i18n-server";

// দোকানের ভেতরের পাতা সার্চ ইঞ্জিনে যাবে না
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await initLang();
  return <div className="min-h-dvh bg-slate-50">{children}</div>;
}
