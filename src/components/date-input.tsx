"use client";

import { useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import { t as tr } from "@/lib/i18n";
import { toBn } from "@/lib/format";

// বাংলাদেশি নিয়মে তারিখ: দিন/মাস/বছর
export function dmy(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  if (!y || !m || !d) return "";
  return toBn(`${d}/${m}/${y}`);
}

// তারিখের ঘর: দিন/মাস/বছর দেখায় (ব্রাউজারের আমেরিকান মাস/দিন নয়), ঘরের যেকোনো জায়গায় চাপলে ক্যালেন্ডার খোলে।
// ভেতরে আসল date input থাকে, তাই ফর্মে name দিলে মান yyyy-mm-dd হিসেবেই যায়।
export function DateInput({
  value,
  defaultValue,
  onChange,
  name,
  min,
  max,
  disabled,
  className = "",
  placeholder,
}: {
  value?: string;
  defaultValue?: string;
  onChange?: (v: string) => void;
  name?: string;
  min?: string;
  max?: string;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [inner, setInner] = useState(defaultValue ?? "");
  const v = value !== undefined ? value : inner;

  const open = () => {
    const el = ref.current;
    if (!el || disabled) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
      el.click();
    }
  };

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled || undefined}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      }}
      className={`input relative flex items-center gap-2 whitespace-nowrap ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"} ${className}`}
    >
      <span className={v ? "" : "text-slate-400"}>{v ? dmy(v) : placeholder ?? tr("দিন/মাস/বছর")}</span>
      <CalendarDays className="ml-auto h-4 w-4 shrink-0 text-slate-500" aria-hidden />
      <input
        ref={ref}
        type="date"
        name={name}
        value={v}
        min={min}
        max={max}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
        onChange={(e) => {
          if (value === undefined) setInner(e.target.value);
          onChange?.(e.target.value);
        }}
      />
    </div>
  );
}
