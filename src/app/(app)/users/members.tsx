"use client";

import { t, trMap } from "@/lib/i18n";
import { safe } from "@/lib/api-client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ROLE_LABELS } from "@/lib/permissions";
import type { Role } from "@/db/schema";
import { toBn } from "@/lib/format";
import { addMemberAction, resetPasswordAction, updateMemberAction } from "./actions";

type Member = { userId: string; name: string; phone: string; role: Role; active: boolean };
const ROLE_HELP: Record<Role, string> = trMap({
  owner: "সব কিছু, ইউজার ও সাবস্ক্রিপশনসহ",
  manager: "বিক্রি, কেনা, খরচ, রিপোর্ট, প্রোডাক্ট; ইউজার ছাড়া",
  staff: "শুধু বিক্রি, ফেরত, বাকি আদায়; কেনা দাম ও লাভ দেখবে না",
});

export function Members({ members, me, limit }: { members: Member[]; me: string; limit: number }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const active = members.filter((m) => m.active).length;

  const act = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, ok: string) =>
    start(async () => {
      const r = await fn();
      setMsg(r.ok ? { ok: true, text: ok } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });

  return (
    <div className="space-y-6">
      <div className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>{t("নাম")}</th><th>{t("মোবাইল")}</th><th>{t("রোল")}</th><th></th></tr></thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.userId} className={m.active ? "" : "opacity-50"}>
                <td>{m.name}{m.userId === me && <span className="text-xs text-slate-500"> {t("(আপনি)")}</span>}</td>
                <td>{toBn(m.phone)}</td>
                <td>
                  {m.userId === me ? ROLE_LABELS[m.role] : (
                    <select className="input w-auto py-1" defaultValue={m.role} disabled={pending} onChange={(e) => act(() => updateMemberAction(m.userId, { role: e.target.value as Role }), t("রোল বদলেছে"))}>
                      {(Object.keys(ROLE_LABELS) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                    </select>
                  )}
                </td>
                <td className="space-x-3 text-right whitespace-nowrap">
                  {m.userId !== me && (
                    <>
                      <button
                        className="text-sm text-slate-600 underline"
                        onClick={() => {
                          const pw = prompt(t("{0}-এর নতুন পাসওয়ার্ড (অন্তত ৬ অক্ষর)", m.name));
                          if (pw) act(() => resetPasswordAction(m.userId, pw), t("পাসওয়ার্ড বদলেছে, তাকে নতুন পাসওয়ার্ড জানিয়ে দিন"));
                        }}
                      >
                        {t("পাসওয়ার্ড")}
                      </button>
                      <button className="text-sm text-slate-600 underline" onClick={() => act(() => updateMemberAction(m.userId, { active: !m.active }), m.active ? t("বন্ধ করা হয়েছে") : t("চালু করা হয়েছে"))}>
                        {m.active ? t("বন্ধ করুন") : t("চালু করুন")}
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {msg && <p className={`text-sm ${msg.ok ? "text-brand-700" : "text-red-600"}`}>{msg.text}</p>}

      <form
        className="card max-w-xl space-y-3 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const fd = new FormData(form);
          start(async () => {
            const r = await safe(addMemberAction({ name: String(fd.get("name")), phone: String(fd.get("phone")), password: String(fd.get("password") ?? ""), role: fd.get("role") as Role }));
            if (!r.ok) return setMsg({ ok: false, text: r.error });
            setMsg({ ok: true, text: r.data.existing ? t("যোগ হয়েছে। তার আগের অ্যাকাউন্টের পাসওয়ার্ড দিয়েই লগইন করবেন।") : t("যোগ হয়েছে। মোবাইল নম্বর আর পাসওয়ার্ড তাকে জানিয়ে দিন।") });
            form.reset();
            router.refresh();
          });
        }}
      >
        <div className="font-semibold">{t("নতুন ইউজার (")}{toBn(active)}/{toBn(limit)} {t("জন)")}</div>
        <div className="grid gap-3 sm:grid-cols-2">
          <input name="name" className="input" placeholder={t("নাম")} />
          <input name="phone" className="input" inputMode="tel" placeholder={t("মোবাইল নম্বর")} required />
          <input name="password" type="text" className="input" placeholder={t("পাসওয়ার্ড (অন্তত ৬ অক্ষর)")} autoComplete="off" />
          <select name="role" className="input" defaultValue="staff">
            {(Object.keys(ROLE_LABELS) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </select>
        </div>
        <ul className="space-y-0.5 text-xs text-slate-500">
          {(Object.keys(ROLE_HELP) as Role[]).map((r) => <li key={r}><b>{ROLE_LABELS[r]}:</b> {ROLE_HELP[r]}</li>)}
        </ul>
        <button className="btn-primary" disabled={pending || active >= limit}>{active >= limit ? t("ইউজার সীমা পূর্ণ") : t("যোগ করুন")}</button>
      </form>
    </div>
  );
}
