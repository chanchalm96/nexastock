"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { t } from "@/lib/i18n";

export type BellItem = { sig: string; text: string; href: string; tone: "red" | "amber" | "slate" };

// ঘণ্টা: দোকানের দরকারি খবর (কম স্টক, স্টক শেষ, পুরোনো বাকি...)। কোনটা দেখা হয়েছে ব্রাউজারে মনে রাখে।
export function AlertsBell({ items, storeKey, align = "right" }: { items: BellItem[]; storeKey: string; align?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState<Set<string> | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setSeen(new Set(JSON.parse(localStorage.getItem(storeKey) ?? "[]") as string[]));
    } catch {
      setSeen(new Set());
    }
  }, [storeKey]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const unread = seen ? items.filter((i) => !seen.has(i.sig)).length : 0;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      // খুললেই সব দেখা হয়েছে ধরা
      const all = new Set(items.map((i) => i.sig));
      setSeen(all);
      try {
        localStorage.setItem(storeKey, JSON.stringify([...all]));
      } catch {}
    }
  };

  const dot = { red: "bg-rose-500", amber: "bg-amber-500", slate: "bg-slate-400" };

  return (
    <div ref={box} className="relative">
      <button onClick={toggle} className="relative flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100" aria-label={t("খবর")}>
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white">{unread}</span>}
      </button>
      {open && (
        <div className={`z-50 overflow-hidden rounded-xl border border-slate-200 bg-(--nx-surface) shadow-xl ${align === "right" ? "fixed inset-x-3 top-[3.75rem] sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-1 sm:w-80" : "absolute left-0 mt-1 w-72"}`}>
          <div className="border-b border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-900">{t("খবর")}</div>
          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500">{t("এখন নতুন কিছু নেই।")}</p>
          ) : (
            <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
              {items.map((i) => (
                <li key={i.sig}>
                  <Link href={i.href} onClick={() => setOpen(false)} className="flex items-start gap-3 px-4 py-3 text-sm hover:bg-slate-50">
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot[i.tone]}`} />
                    <span className="text-slate-700">{i.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
