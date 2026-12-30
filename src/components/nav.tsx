"use client";
import { ChevronDown } from "lucide-react";
import { cropStyle } from "./image-cropper";
import type { LogoCrop } from "@/db/schema";
import { Logo } from "@/components/logo";

import { t } from "@/lib/i18n";
import { toBn } from "@/lib/format";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { useDismiss } from "./use-dismiss";
import { MoneyPrivacy } from "./money-privacy";
import { Icon, type IconName } from "./icons";
import { LangToggle, ThemeToggle } from "./prefs";
import { AlertsBell, type BellItem } from "./alerts-bell";

export type NavItem = { href: string; label: string; icon: IconName; group?: string; badge?: string };

function isActive(path: string, href: string) {
  if (href === "/") return path === "/";
  if (href === "/sales") return path === "/sales" || (path.startsWith("/sales/") && !path.startsWith("/sales/new"));
  return path === href || path.startsWith(`${href}/`);
}

export function Sidebar({ items, shopName, shopLogo, shopCrop, userName, userPhone, roleLabel, logout, alerts = [], alertsKey = "nx:seen-alerts" }: {
  items: NavItem[];
  alerts?: BellItem[];
  alertsKey?: string;
  userPhone?: string;
  shopName: string;
  shopLogo?: string | null;
  shopCrop?: LogoCrop | null;
  userName: string;
  roleLabel: string;
  logout: () => Promise<void>;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [prof, setProf] = useState(false);
  const profBox = useRef<HTMLDivElement>(null);
  const closeProf = useCallback(() => setProf(false), []);
  useDismiss(profBox, prof, closeProf);
  // বড় পর্দায় পাশের মেনুর মাথায় একই প্রোফাইল মেনু
  const [profD, setProfD] = useState(false);
  const profDBox = useRef<HTMLDivElement>(null);
  const closeProfD = useCallback(() => setProfD(false), []);
  useDismiss(profDBox, profD, closeProfD);
  const groups = [...new Set(items.map((i) => i.group ?? ""))];

  const list = (
    <nav className="space-y-4 px-3 py-3">
      {groups.map((g) => (
        <div key={g}>
          {g && <div className="mb-1 px-3 text-[11px] font-semibold tracking-wide text-slate-400">{g}</div>}
          <div className="space-y-0.5">
            {items.filter((i) => (i.group ?? "") === g).map((i) => {
              const active = isActive(path, i.href);
              // ফাইল নামানো (Android অ্যাপ): পাতা নয়, তাই সাধারণ লিংক
              if (i.href.startsWith("/download/")) return (
                <a key={i.href} href={i.href} download="nexastock.apk" className="flex items-center gap-3 rounded-xl px-3 py-2 text-[14.5px] text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
                  <Icon name={i.icon} className="h-[18px] w-[18px] shrink-0" />
                  <span className="flex-1">{i.label}</span>
                </a>
              );
              return (
                <Link
                  key={i.href}
                  href={i.href}
                  onClick={() => setOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2 text-[14.5px] transition ${active ? "bg-brand-600 font-medium text-ink-900 shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"}`}
                >
                  <Icon name={i.icon} className="h-[18px] w-[18px] shrink-0" />
                  <span className="flex-1">{i.label}</span>
                  {i.badge && <span className="rounded-full bg-amber-100 px-1.5 text-xs font-semibold text-amber-800" title={i.badge}>{i.badge}</span>}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  // দোকানের ছবি (রসিদের লোগো), না থাকলে নামের প্রথম অক্ষর
  const avatar = (size: string, text: string) =>
    shopLogo ? (
      <span role="img" aria-label={shopName} className={`nx-light shrink-0 rounded-xl border border-slate-200 bg-white ${size}`} style={cropStyle(shopLogo, shopCrop)} />
    ) : (
      <span className={`flex shrink-0 items-center justify-center rounded-xl bg-brand-600 font-semibold text-ink-900 ${size} ${text}`}>{shopName.trim().charAt(0) || t("দ")}</span>
    );
  const masked = userPhone && userPhone.length >= 8 ? `${userPhone.slice(0, 4)}****${userPhone.slice(-3)}` : userPhone;

  // মেনুর মাথা: NexaStock লোগো, তারপর দোকানের ছবি, নাম আর কে লগইন করেছে
  // ছোট এক সারি: গোল ছবি, পাশে দোকানের নাম আর কে লগইন (চানচলের চাওয়া, মেনু যেন উপরে ওঠে)
  const shopBlock = (
    <>
      {avatar("h-10 w-10 rounded-full!", "text-base")}
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-sm font-semibold text-slate-900">{shopName}</span>
        <span className="block truncate text-xs text-slate-500" title={masked ? toBn(masked) : undefined}>{userName} · {roleLabel}</span>
      </span>
    </>
  );
  const header = (desktop: boolean) => (
    <div className="border-b border-slate-200 px-5 pt-4 pb-3">
      <div className="flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2" onClick={() => setOpen(false)}>
          <Logo className="h-7" />
        </Link>
        <div className="hidden lg:block"><AlertsBell items={alerts} storeKey={alertsKey} align="left" /></div>
      </div>
      {desktop ? (
        <div ref={profDBox} className="relative mt-2">
          <button type="button" onClick={() => setProfD((v) => !v)} aria-expanded={profD} aria-label={t("প্রোফাইল")} className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-slate-100">
            {shopBlock}
            <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${profD ? "rotate-180" : ""}`} />
          </button>
          {profD && profilePanel("absolute inset-x-0 top-full mt-1", closeProfD, true)}
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-2.5">{shopBlock}</div>
      )}
    </div>
  );


  // দোকানের নামে চাপলে: ভাষা, আলো/অন্ধকার, টাকা লুকানো, অ্যাকাউন্ট, লগআউট (ফোনে উপরের বারে, বড় পর্দায় পাশের মেনুর মাথায়; শুধু এক জায়গায়)
  function profilePanel(pos: string, done: () => void, compact = false) {
    return (
    <div className={`${pos} z-50 overflow-hidden rounded-xl border border-slate-200 bg-(--nx-surface) text-left shadow-xl`}>
      <div className={`flex items-center gap-3 border-b border-slate-200 px-4 py-3 ${compact ? "justify-center" : ""}`}>
        {!compact && avatar("h-10 w-10", "text-base")}
        <div className={`min-w-0 flex-1 ${compact ? "hidden" : ""}`}>
          <div className="truncate text-sm font-semibold text-slate-900">{shopName}</div>
          <div className="truncate text-xs text-slate-500">{userName} · {roleLabel}</div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <LangToggle className="h-8! min-w-8! rounded-lg! px-2! text-xs!" />
          <ThemeToggle className="h-8! w-8! rounded-lg! [&_svg]:h-4 [&_svg]:w-4" />
          <MoneyPrivacy className="h-8! w-8! rounded-lg! [&_svg]:h-4 [&_svg]:w-4" />
        </div>
      </div>
      <div className="divide-y divide-slate-100 text-sm text-slate-700">
        <Link href="/account" onClick={done} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50"><Icon name="account" className="h-[18px] w-[18px]" />{t("আমার অ্যাকাউন্ট")}</Link>
        <form action={logout} onSubmit={() => navigator.serviceWorker?.controller?.postMessage("nx:clear-pages")}>
          <button className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50"><Icon name="logout" className="h-[18px] w-[18px]" />{t("লগআউট")}</button>
        </form>
      </div>
    </div>
    );
  }

  const tabs: { href: string; label: string; icon: IconName }[] = [
    { href: "/", label: t("হোম"), icon: "home" },
    { href: "/products", label: t("প্রোডাক্ট"), icon: "products" },
    { href: "/sales/new", label: t("বিক্রি"), icon: "sale" },
    { href: "/sales", label: t("বিক্রির তালিকা"), icon: "sales" },
    { href: "/dues", label: t("বাকি"), icon: "dues" },
  ];

  return (
    <>
      <aside className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-slate-200 bg-slate-50/60 lg:flex">
        {header(true)}
        <div className="flex-1 overflow-y-auto">{list}</div>
      </aside>

      {/* মোবাইলে উপরের বার: মেনু, NexaStock লোগো, দোকানের নাম */}
      <div className="no-print fixed inset-x-0 top-0 z-30 flex h-14 items-center gap-2 overflow-x-clip border-b border-slate-200 bg-white/95 px-3 backdrop-blur lg:hidden">
        <button onClick={() => setOpen(true)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100" aria-label={t("মেনু")}>
          <Icon name="menu" className="h-6 w-6" />
        </button>
        <Link href="/" className="flex shrink-0 items-center"><Logo className="h-6" /></Link>
        <div className="ml-auto shrink-0"><AlertsBell items={alerts} storeKey={alertsKey} /></div>
        <div ref={profBox} className="flex min-w-0">
        <button onClick={() => setProf((v) => !v)} className="flex min-w-0 items-center gap-2 rounded-lg px-1 py-1 text-left" aria-label={t("প্রোফাইল")} aria-expanded={prof}>
          <span className="hidden min-w-0 truncate text-sm font-medium text-slate-700 min-[380px]:inline">{shopName}</span>
          <span className="flex shrink-0">{avatar("h-8 w-8", "text-sm")}</span>
        </button>
        {prof && profilePanel("fixed inset-x-3 top-[3.75rem] sm:inset-x-auto sm:right-3 sm:w-80", closeProf)}
        </div>
      </div>

      {/* মোবাইলে নিচের বার */}
      <div className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 overflow-hidden border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {tabs.map((i) => {
          const center = i.href === "/sales/new";
          const active = isActive(path, i.href);
          return (
            <Link key={i.href} href={i.href} className={`flex min-w-0 flex-col items-center gap-0.5 px-0.5 py-2 text-center text-[11px] leading-tight ${active ? "font-medium text-brand-700" : "text-slate-500"}`}>
              {center ? (
                <span className="-mt-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-ink-900 shadow-lg shadow-brand-600/30"><Icon name="plus" className="h-6 w-6" /></span>
              ) : (
                <Icon name={i.icon} className="h-5 w-5" />
              )}
              {i.label}
            </Link>
          );
        })}
      </div>

      {open && (
        <div className="no-print fixed inset-0 z-40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-ink-900/50" />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-slate-50" onClick={(e) => e.stopPropagation()}>
            {header(false)}
            <div className="flex-1 overflow-y-auto">{list}</div>
          </div>
        </div>
      )}
    </>
  );
}
