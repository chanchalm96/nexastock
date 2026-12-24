"use client";

import { t } from "@/lib/i18n";
import { PasswordInput } from "@/components/password-input";
import { safe } from "@/lib/api-client";
import { useState, useTransition } from "react";
import { changePasswordAction } from "../users/actions";

export function PasswordForm() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="card max-w-md space-y-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        if (fd.get("next") !== fd.get("again")) return setMsg({ ok: false, text: t("নতুন পাসওয়ার্ড দুইবার একই হয়নি") });
        start(async () => {
          const r = await safe(changePasswordAction(String(fd.get("current")), String(fd.get("next"))));
          setMsg(r.ok ? { ok: true, text: t("পাসওয়ার্ড বদলেছে। অন্য সব ফোন/কম্পিউটার থেকে লগআউট হয়ে গেছে।") } : { ok: false, text: r.error });
          if (r.ok) form.reset();
        });
      }}
    >
      <div className="font-semibold">{t("পাসওয়ার্ড বদলান")}</div>
      <PasswordInput name="current" className="input" placeholder={t("বর্তমান পাসওয়ার্ড")} autoComplete="current-password" required />
      <PasswordInput name="next" className="input" placeholder={t("নতুন পাসওয়ার্ড")} minLength={6} autoComplete="new-password" required />
      <PasswordInput name="again" className="input" placeholder={t("নতুন পাসওয়ার্ড আবার")} minLength={6} autoComplete="new-password" required />
      {msg && <p className={`text-sm ${msg.ok ? "text-brand-700" : "text-red-600"}`}>{msg.text}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? t("সেভ হচ্ছে...") : t("বদলান")}</button>
    </form>
  );
}
