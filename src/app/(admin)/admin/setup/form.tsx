"use client";

import { t } from "@/lib/i18n";
import { useActionState } from "react";
import { PasswordInput } from "@/components/password-input";
import { adminSetupAction } from "../actions";

export function AdminSetupForm() {
  const [state, action, pending] = useActionState(adminSetupAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="email">{t("ইমেইল")}</label>
        <input id="email" name="email" type="email" className="input" autoComplete="username" required />
      </div>
      <div>
        <label className="label" htmlFor="password">{t("নতুন পাসওয়ার্ড (অন্তত ১০ অক্ষর)")}</label>
        <PasswordInput id="password" name="password" className="input" minLength={10} autoComplete="new-password" required />
      </div>
      <div>
        <label className="label" htmlFor="again">{t("নতুন পাসওয়ার্ড আবার")}</label>
        <PasswordInput id="again" name="again" className="input" minLength={10} autoComplete="new-password" required />
      </div>
      {state?.error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{state.error}</p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? t("অপেক্ষা করুন...") : t("পাসওয়ার্ড দিন")}</button>
    </form>
  );
}
