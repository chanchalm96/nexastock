"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export type NavItem = { href: string; label: string; icon: string };

function isActive(path: string, href: string) {
  if (href === "/") return path === "/";
  return path === href || path.startsWith(`${href}/`);
}

export function Sidebar({ items, shopName, userName, roleLabel, logout }: {
  items: NavItem[];
  shopName: string;
  userName: string;
  roleLabel: string;
  logout: () => Promise<void>;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  const list = (
    <nav className="flex flex-col gap-0.5 p-2">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          onClick={() => setOpen(false)}
          className={`flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] ${isActive(path, i.href) ? "bg-brand-50 font-semibold text-brand-700" : "text-slate-700 hover:bg-slate-100"}`}
        >
          <span className="w-5 text-center" aria-hidden>{i.icon}</span>
          {i.label}
        </Link>
      ))}
    </nav>
  );

  const header = (
    <div className="border-b border-slate-200 p-4">
      <div className="text-lg font-bold text-brand-700">Nexastock</div>
      <div className="truncate text-sm font-medium">{shopName}</div>
      <div className="truncate text-xs text-slate-500">{userName} · {roleLabel}</div>
    </div>
  );

  const footer = (
    <form action={logout} className="border-t border-slate-200 p-3">
      <button className="w-full rounded-lg px-3 py-2 text-left text-sm text-slate-600 hover:bg-slate-100">লগআউট</button>
    </form>
  );

  return (
    <>
      <aside className="no-print sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        {header}
        <div className="flex-1 overflow-y-auto">{list}</div>
        {footer}
      </aside>

      {/* মোবাইলে নিচের বার */}
      <div className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {[
          { href: "/", label: "হোম", icon: "🏠" },
          { href: "/products", label: "প্রোডাক্ট", icon: "📦" },
          { href: "/sales/new", label: "বিক্রি", icon: "＋" },
          { href: "/dues", label: "বাকি", icon: "📒" },
        ].map((i) => (
          <Link
            key={i.href}
            href={i.href}
            className={`flex flex-col items-center py-2 text-xs ${i.href === "/sales/new" ? "font-semibold text-brand-700" : isActive(path, i.href) ? "text-brand-700" : "text-slate-600"}`}
          >
            <span className={i.href === "/sales/new" ? "flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-lg text-white" : "text-lg"}>{i.icon}</span>
            {i.label}
          </Link>
        ))}
        <button onClick={() => setOpen(true)} className="flex flex-col items-center py-2 text-xs text-slate-600">
          <span className="text-lg">☰</span>মেনু
        </button>
      </div>

      {open && (
        <div className="no-print fixed inset-0 z-40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-black/30" />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white" onClick={(e) => e.stopPropagation()}>
            {header}
            <div className="flex-1 overflow-y-auto">{list}</div>
            {footer}
          </div>
        </div>
      )}
    </>
  );
}
