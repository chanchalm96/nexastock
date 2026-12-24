"use client";

import { t } from "@/lib/i18n";
import { useRef, useState, type ReactNode } from "react";
import { UploadCloud, FileCheck2 } from "lucide-react";

// ফাইল দেওয়ার জায়গা: টেনে এনে ফেলা যায়, চাপ দিলে ফাইল বাছার ঘর খোলে
export function FileDrop(p: {
  accept: string;
  hint: string; // কোন ফাইল চলে, যেমন "Excel (.xlsx) বা CSV"
  onFile: (f: File) => void;
  onFiles?: (fs: File[]) => void; // multiple হলে একসাথে কয়েকটা ফাইল (যে ক্রমে বাছা)
  multiple?: boolean;
  fileName?: string | null;
  busy?: boolean;
  capture?: "environment" | "user";
  compact?: boolean;
  title?: string;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const pick = (f?: File | null) => {
    if (f && !p.busy) p.onFile(f);
  };
  const pickMany = (list?: FileList | null) => {
    const fs = Array.from(list ?? []);
    if (!fs.length || p.busy) return;
    if (p.multiple && p.onFiles) p.onFiles(fs);
    else pick(fs[0]);
  };
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={p.title ?? t("ফাইল বাছুন")}
      onClick={() => !p.busy && ref.current?.click()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (!p.busy) ref.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        pickMany(e.dataTransfer.files);
      }}
      className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed text-center transition outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
        p.compact ? "px-4 py-5" : "px-6 py-10"
      } ${over ? "border-brand-500 bg-brand-50" : p.fileName ? "border-brand-400 bg-brand-50/50" : "border-slate-300 bg-slate-50 hover:border-brand-500 hover:bg-brand-50/40"} ${p.busy ? "cursor-wait opacity-70" : ""}`}
    >
      {p.fileName ? (
        <FileCheck2 className={`${p.compact ? "h-8 w-8" : "h-10 w-10"} text-brand-700`} aria-hidden />
      ) : (
        <span className={`flex items-center justify-center rounded-full bg-brand-100 ${p.compact ? "h-11 w-11" : "h-14 w-14"}`}>
          <UploadCloud className={`${p.compact ? "h-6 w-6" : "h-7 w-7"} text-brand-700`} aria-hidden />
        </span>
      )}
      {p.fileName ? (
        <>
          <div className="max-w-full truncate font-medium text-slate-900">{p.fileName}</div>
          <div className="text-xs text-slate-500">{p.busy ? t("পড়া হচ্ছে...") : t("অন্য ফাইল দিতে আবার চাপুন বা টেনে আনুন")}</div>
        </>
      ) : (
        <>
          <div className="font-medium text-slate-900">{p.title ?? t("ফাইল এখানে টেনে আনুন")}</div>
          <div className="text-sm text-slate-600">
            {t("অথবা")} <span className="font-medium text-brand-700 underline">{p.capture ? t("ছবি তুলুন বা বাছুন") : t("চাপ দিয়ে ফাইল বাছুন")}</span>
          </div>
          <div className="text-xs text-slate-500">{p.busy ? t("পড়া হচ্ছে...") : p.hint}</div>
        </>
      )}
      {p.children}
      <input
        ref={ref}
        type="file"
        accept={p.accept}
        capture={p.capture}
        multiple={p.multiple}
        className="hidden"
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          pickMany(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}
