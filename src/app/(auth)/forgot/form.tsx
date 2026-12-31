"use client";

import { t } from "@/lib/i18n";
import { PasswordInput } from "@/components/password-input";
import { useActionState } from "react";
import { forgotAction } from "../actions";

export function ForgotForm() {
  const [state, action, pending] = useActionState(forgotAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="phone">{t("মোবাইল নম্বর")}</label>
        <input id="phone" name="phone" className="input" inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX" required />
      </div>
      <div>
        <label className="label" htmlFor="code">{t("রিকভারি কোড")}</label>
        <input id="code" name="code" className="input uppercase tracking-wider" autoComplete="off" placeholder="XXXX-XXXX-XXXX" required />
      </div>
      <div>
        <label className="label" htmlFor="password">{t("নতুন পাসওয়ার্ড")}</label>
        <PasswordInput id="password" name="password" className="input" minLength={6} autoComplete="new-password" required />
      </div>
      <div>
        <label className="label" htmlFor="again">{t("নতুন পাসওয়ার্ড আবার")}</label>
        <PasswordInput id="again" name="again" className="input" minLength={6} autoComplete="new-password" required />
      </div>
      {state?.error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{state.error}</p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? t("অপেক্ষা করুন...") : t("নতুন পাসওয়ার্ড দিন")}</button>
    </form>
  );
}
