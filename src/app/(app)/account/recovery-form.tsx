"use client";

import { t } from "@/lib/i18n";
import { PasswordInput } from "@/components/password-input";
import { useState, useTransition } from "react";
import { safe } from "@/lib/api-client";
import { createRecoveryCodeAction } from "../users/actions";

// রিকভারি কোড বানানো: একবারই দেখানো হয়, লিখে রাখতে হয়
export function RecoveryForm({ hasCode }: { hasCode: boolean }) {
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (code) {
    return (
      <div className="card max-w-md space-y-3 border-brand-100 bg-brand-50 p-4">
        <div className="font-semibold">{t("আপনার রিকভারি কোড")}</div>
        <div className="rounded-lg bg-white p-3 text-center font-mono text-2xl tracking-widest select-all">{code}</div>
        <p className="text-sm text-slate-700">{t("কোডটা কাগজে বা ফোনের নোটে লিখে নিরাপদ জায়গায় রাখুন। এটা আর দেখানো হবে না। পাসওয়ার্ড ভুলে গেলে লগইন পাতার \"পাসওয়ার্ড ভুলে গেছেন?\" থেকে এই কোড দিয়ে নতুন পাসওয়ার্ড দিতে পারবেন।")}</p>
        <button className="btn-secondary" onClick={() => navigator.clipboard?.writeText(code)}>{t("কপি করুন")}</button>
      </div>
    );
  }
  return (
    <form
      className="card max-w-md space-y-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setError(null);
        start(async () => {
          const r = await safe(createRecoveryCodeAction(String(fd.get("password"))));
          if (r.ok) setCode(r.data);
          else setError(r.error);
        });
      }}
    >
      <div className="font-semibold">{t("পাসওয়ার্ড ভুলে গেলে")}</div>
      <p className="text-sm text-slate-600">
        {hasCode
          ? t("আপনার একটা রিকভারি কোড আছে। হারিয়ে ফেললে নতুন কোড বানান, আগেরটা আর কাজ করবে না।")
          : t("এখনো রিকভারি কোড বানানো হয়নি। পাসওয়ার্ড ভুলে গেলে এই কোড দিয়েই নিজে নতুন পাসওয়ার্ড দিতে পারবেন, SMS লাগবে না।")}
      </p>
      <PasswordInput name="password" className="input" placeholder={t("বর্তমান পাসওয়ার্ড")} autoComplete="current-password" required />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? t("অপেক্ষা করুন...") : hasCode ? t("নতুন কোড বানান") : t("রিকভারি কোড বানান")}</button>
    </form>
  );
}
