"use client";

import { t } from "@/lib/i18n";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

// লিখতে লিখতেই URL-এর ?q= বদলায়, পেজ নতুন ফলাফল দেখায়
export function SearchBox({ placeholder = t("সার্চ করুন..."), param = "q", autoFocus = false }: { placeholder?: string; param?: string; autoFocus?: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [value, setValue] = useState(sp.get(param) ?? "");
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function onChange(v: string) {
    setValue(v);
    // পাতার তালিকা সার্ভারের উত্তরের অপেক্ষা না করে সাথে সাথে দেখাতে পারে
    window.dispatchEvent(new CustomEvent("nx:search", { detail: { path, param, value: v } }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const next = new URLSearchParams(sp.toString());
      if (v.trim()) next.set(param, v);
      else next.delete(param);
      next.delete("page");
      start(() => router.replace(`${path}?${next.toString()}`, { scroll: false }));
    }, 200);
  }

  return (
    <div className="relative w-full">
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="input pl-9"
      />
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400">⌕</span>
      {pending && <span className="pointer-events-none absolute top-1/2 right-9 -translate-y-1/2 text-xs text-slate-400">{t("খুঁজছি...")}</span>}
    </div>
  );
}
