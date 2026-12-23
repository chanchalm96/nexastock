"use client";

import { useActionState } from "react";
import { PasswordInput } from "@/components/password-input";
import { adminLoginAction } from "../actions";

export function AdminLoginForm() {
  const [state, action, pending] = useActionState(adminLoginAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="email">ইমেইল</label>
        <input id="email" name="email" type="email" className="input" autoComplete="username" required />
      </div>
      <div>
        <label className="label" htmlFor="password">পাসওয়ার্ড</label>
        <PasswordInput id="password" name="password" className="input" autoComplete="current-password" required />
      </div>
      {state?.error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{state.error}</p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? "অপেক্ষা করুন..." : "লগইন"}</button>
    </form>
  );
}
