"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { curLang, LANG_COOKIE, THEME_COOKIE, t } from "@/lib/i18n";

const YEAR = 60 * 60 * 24 * 365;
const setCookie = (k: string, v: string) => { document.cookie = `${k}=${v}; path=/; max-age=${YEAR}; samesite=lax`; };

const box = "inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50";

// ডার্ক/লাইট বোতাম: সাথে সাথে বদলায়, কুকিতে মনে থাকে
export function ThemeToggle({ className = "" }: { className?: string }) {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  const flip = () => {
    const d = !dark;
    setDark(d);
    document.documentElement.classList.toggle("dark", d);
    setCookie(THEME_COOKIE, d ? "dark" : "light");
  };
  const label = dark ? t("লাইট মোড") : t("ডার্ক মোড");
  return (
    <button type="button" onClick={flip} className={`${box} w-10 ${className}`} aria-label={label} title={label}>
      {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}

// বাংলা/ইংরেজি বোতাম: কুকি বদলে পাতা আবার লোড
export function LangToggle({ className = "" }: { className?: string }) {
  const en = curLang() === "en";
  const flip = () => {
    setCookie(LANG_COOKIE, en ? "bn" : "en");
    window.location.reload();
  };
  return (
    <button type="button" onClick={flip} className={`${box} min-w-10 px-2.5 text-sm font-semibold ${className}`} aria-label={en ? t("বাংলায় দেখুন") : "Switch to English"} title={en ? t("বাংলায় দেখুন") : "Switch to English"}>
      {en ? t("বাং") : "EN"}
    </button>
  );
}
