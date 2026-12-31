"use client";

import { t } from "@/lib/i18n";
import { PasswordInput } from "@/components/password-input";
import { useActionState } from "react";
import Link from "next/link";
import { loginAction } from "../actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="phone">{t("মোবাইল নম্বর")}</label>
        <input id="phone" name="phone" className="input" inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX" required />
      </div>
      <div>
        <label className="label" htmlFor="password">{t("পাসওয়ার্ড")}</label>
        <PasswordInput id="password" name="password" className="input" autoComplete="current-password" required />
      </div>
      {state?.error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{state.error}</p>}
      <div className="text-right text-sm"><Link href="/forgot" className="text-brand-700 underline">{t("পাসওয়ার্ড ভুলে গেছেন?")}</Link></div>
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? t("অপেক্ষা করুন...") : t("লগইন")}
      </button>
      <p className="text-center text-xs text-slate-500">{t("একবার লগইন করলে নিজে লগআউট না করা পর্যন্ত লগইন থাকে, কোনো OTP লাগবে না।")}</p>
    </form>
  );
}
