"use client";

import { t } from "@/lib/i18n";
import { Eye, EyeOff } from "lucide-react";
import { useEffect, useState } from "react";

const KEY = "nx:hide-money";

// কাস্টমারের সামনে টাকার অংক ঝাপসা করার বোতাম (এই ফোন/কম্পিউটারে মনে থাকে)
export function MoneyPrivacy({ className = "" }: { className?: string }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const h = localStorage.getItem(KEY) === "1";
    setHidden(h);
    document.documentElement.classList.toggle("hide-money", h);
  }, []);
  const flip = () => {
    const h = !hidden;
    setHidden(h);
    localStorage.setItem(KEY, h ? "1" : "0");
    document.documentElement.classList.toggle("hide-money", h);
  };
  return (
    <button
      type="button"
      onClick={flip}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 ${className}`}
      aria-label={hidden ? t("টাকার অংক দেখান") : t("টাকার অংক লুকান")}
      title={hidden ? t("টাকার অংক দেখান") : t("টাকার অংক লুকান")}
    >
      {hidden ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
    </button>
  );
}
