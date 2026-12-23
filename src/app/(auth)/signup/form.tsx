"use client";

import { PasswordInput } from "@/components/password-input";
import { useActionState, useState } from "react";
import { signupAction } from "../actions";

type T = { id: string; label: string; fields: string[] };

export function SignupForm({ types }: { types: T[] }) {
  const [state, action, pending] = useActionState(signupAction, undefined);
  const [type, setType] = useState(types[0]?.id ?? "general");
  const selected = types.find((t) => t.id === type);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="shopName">দোকানের নাম</label>
        <input id="shopName" name="shopName" className="input" required />
      </div>
      <div>
        <label className="label">ব্যবসার ধরন</label>
        <div className="grid grid-cols-2 gap-2">
          {types.map((t) => (
            <label
              key={t.id}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-sm ${type === t.id ? "border-brand-500 bg-brand-50 font-medium text-brand-700" : "border-slate-300"}`}
            >
              <input type="radio" name="businessType" value={t.id} checked={type === t.id} onChange={() => setType(t.id)} className="sr-only" />
              {t.label}
            </label>
          ))}
        </div>
        {selected && selected.fields.length > 0 && (
          <p className="mt-2 text-xs text-slate-500">
            প্রোডাক্টে বাড়তি ঘর থাকবে: {selected.fields.join(", ")}। পরে সেটিংস থেকে বদলানো যাবে।
          </p>
        )}
      </div>
      <div>
        <label className="label" htmlFor="ownerName">আপনার নাম</label>
        <input id="ownerName" name="ownerName" className="input" required />
      </div>
      <div>
        <label className="label" htmlFor="phone">মোবাইল নম্বর (এটা দিয়েই লগইন করবেন)</label>
        <input id="phone" name="phone" className="input" inputMode="tel" placeholder="01XXXXXXXXX" required />
      </div>
      <div>
        <label className="label" htmlFor="password">পাসওয়ার্ড</label>
        <PasswordInput id="password" name="password" className="input" minLength={6} autoComplete="new-password" required />
      </div>
      {state?.error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{state.error}</p>}
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? "দোকান খোলা হচ্ছে..." : "দোকান খুলুন"}
      </button>
    </form>
  );
}
