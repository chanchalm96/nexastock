"use client";

import { t, trList } from "@/lib/i18n";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CreditCard, LayoutDashboard, LogOut, Store, ArrowLeft } from "lucide-react";
import { adminLogoutAction } from "../actions";
import { LangToggle, ThemeToggle } from "@/components/prefs";

const ITEMS = trList([
  { href: "/admin", label: "সারাংশ", icon: LayoutDashboard },
  { href: "/admin/shops", label: "দোকান", icon: Store },
  { href: "/admin/payments", label: "পেমেন্ট", icon: CreditCard },
]);

const active = (path: string, href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));

export function AdminNav({ label, viaShop }: { label: string; viaShop: boolean }) {
  const path = usePathname();
  const out = viaShop ? (
    <Link href="/" className="flex items-center gap-2 text-sm text-ink-400 hover:text-white"><ArrowLeft className="h-4 w-4" />{t("দোকানে ফিরুন")}</Link>
  ) : (
    <form action={adminLogoutAction}><button className="flex items-center gap-2 text-sm text-ink-400 hover:text-white"><LogOut className="h-4 w-4" />{t("লগআউট")}</button></form>
  );
  return (
    <>
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col bg-ink-900 text-ink-300 lg:flex">
        <div className="px-5 pt-6 pb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-sm font-bold text-ink-900">N</span>
            <span className="text-lg font-bold tracking-tight text-white">Nexa<span className="text-brand-400">Stock</span></span>
          </div>
          <div className="mt-1 text-xs tracking-wide text-ink-500">{t("সুপার অ্যাডমিন")}</div>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {ITEMS.map((i) => (
            <Link key={i.href} href={i.href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] ${active(path, i.href) ? "bg-white/10 font-medium text-white" : "hover:bg-white/5 hover:text-white"}`}>
              <i.icon className="h-[18px] w-[18px]" strokeWidth={1.8} />{i.label}
            </Link>
          ))}
        </nav>
        <div className="space-y-2 border-t border-white/10 p-4">
          <div className="truncate text-xs text-ink-500">{label}</div>
          <div className="flex items-center justify-between gap-2">{out}<span className="flex gap-1.5"><LangToggle className="h-8" /><ThemeToggle className="h-8 w-8" /></span></div>
        </div>
      </aside>

      {/* ফোনে উপরের বার */}
      <div className="fixed inset-x-0 top-0 z-30 bg-ink-900 lg:hidden">
        <div className="flex items-center justify-between px-4 pt-3">
          <span className="font-bold text-white">Nexa<span className="text-brand-400">Stock</span> <span className="text-xs font-normal text-ink-400">{t("অ্যাডমিন")}</span></span>
          <span className="flex items-center gap-2"><LangToggle className="h-8" /><ThemeToggle className="h-8 w-8" />{out}</span>
        </div>
        <nav className="flex gap-1 px-2 pt-2">
          {ITEMS.map((i) => (
            <Link key={i.href} href={i.href} className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 py-2 text-sm ${active(path, i.href) ? "border-brand-400 font-medium text-white" : "border-transparent text-ink-400"}`}>
              <i.icon className="h-4 w-4" />{i.label}
            </Link>
          ))}
        </nav>
      </div>
    </>
  );
}
