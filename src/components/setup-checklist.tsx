"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import { toBn } from "@/lib/format";
import type { SetupStep } from "@/server/onboarding";

const STEPS: Record<SetupStep["key"], { label: string; href: string; hint: string }> = {
  products: { label: "মাল যোগ করুন", href: "/products/import", hint: "Excel থেকে একবারে, বা একটা একটা করে" },
  cash: { label: "হাতে কত নগদ আছে লিখুন", href: "/cash", hint: "তাহলে দিনশেষের হিসাব মিলবে" },
  sale: { label: "প্রথম বিক্রি করুন", href: "/sales/new", hint: "এক মিনিটের কাজ, সব হিসাব নিজে থেকে হবে" },
  logo: { label: "রসিদে দোকানের লোগো দিন", href: "/settings#logo", hint: "রসিদ দেখতে সুন্দর হয়" },
  code: { label: "পাসওয়ার্ড ফেরতের কোড বানান", href: "/account", hint: "পাসওয়ার্ড ভুলে গেলে কাজে লাগবে" },
};

// নতুন দোকানের ধাপগুলো টিক দিয়ে দেখায়; সব শেষ হলে বা "আর দেখাবেন না" চাপলে লুকায় (এই ব্রাউজারে)
export function SetupChecklist({ steps, shopId }: { steps: SetupStep[]; shopId: string }) {
  const key = `nx:setup-hidden:${shopId}`;
  const [hidden, setHidden] = useState(true);
  useEffect(() => setHidden(localStorage.getItem(key) === "1"), [key]);
  const done = steps.filter((s) => s.done).length;
  if (hidden || done === steps.length) return null;
  const next = steps.find((s) => !s.done);
  return (
    <div className="card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-semibold text-slate-900">{t("দোকান সাজানো: {0}টার মধ্যে {1}টা হয়েছে", toBn(steps.length), toBn(done))}</div>
          <div className="mt-2 h-1.5 w-48 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600" style={{ width: `${(done / steps.length) * 100}%` }} /></div>
        </div>
        <button type="button" className="text-xs text-slate-500 hover:underline" onClick={() => { localStorage.setItem(key, "1"); setHidden(true); }}>{t("আর দেখাবেন না")}</button>
      </div>
      <ol className="mt-3 space-y-1.5">
        {steps.map((s) => {
          const info = STEPS[s.key];
          return (
            <li key={s.key} className="flex items-start gap-2 text-sm">
              <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-xs ${s.done ? "bg-brand-600 text-ink-900" : "border border-slate-300 text-slate-400"}`}>{s.done ? "✓" : ""}</span>
              {s.done ? (
                <span className="text-slate-400 line-through">{t(info.label)}</span>
              ) : (
                <span>
                  <Link href={info.href} className={`font-medium ${s === next ? "text-brand-700 underline" : "text-slate-700 hover:underline"}`}>{t(info.label)}</Link>
                  <span className="text-slate-500"> · {t(info.hint)}</span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
