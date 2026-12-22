"use client";

import { useActionState } from "react";
import { forgotAction } from "../actions";

export function ForgotForm() {
  const [state, action, pending] = useActionState(forgotAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="phone">মোবাইল নম্বর</label>
        <input id="phone" name="phone" className="input" inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX" required />
      </div>
      <div>
        <label className="label" htmlFor="code">রিকভারি কোড</label>
        <input id="code" name="code" className="input uppercase tracking-wider" autoComplete="off" placeholder="XXXX-XXXX-XXXX" required />
      </div>
      <div>
        <label className="label" htmlFor="password">নতুন পাসওয়ার্ড</label>
        <input id="password" name="password" type="password" className="input" minLength={6} autoComplete="new-password" required />
      </div>
      <div>
        <label className="label" htmlFor="again">নতুন পাসওয়ার্ড আবার</label>
        <input id="again" name="again" type="password" className="input" minLength={6} autoComplete="new-password" required />
      </div>
      {state?.error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{state.error}</p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? "অপেক্ষা করুন..." : "নতুন পাসওয়ার্ড দিন"}</button>
    </form>
  );
}
