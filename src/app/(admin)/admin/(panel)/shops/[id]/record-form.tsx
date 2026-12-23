"use client";

import { t } from "@/lib/i18n";
import { safe } from "@/lib/api-client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PLANS } from "@/lib/plans";
import { PAYMENT_METHODS } from "@/lib/business-types";
import { parseMoney, moneyInput } from "@/lib/format";
import { recordSubscriptionAction } from "../../../actions";

export function RecordForm({ shopId }: { shopId: string }) {
  const router = useRouter();
  const [plan, setPlan] = useState(PLANS[0].id);
  const [months, setMonths] = useState("1");
  const [amount, setAmount] = useState(moneyInput(PLANS[0].monthly));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const refresh = (p: string, m: string) => setAmount(moneyInput((PLANS.find((x) => x.id === p)?.monthly ?? 0) * (Number(m) || 1)));
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        setMsg(null);
        start(async () => {
          const r = await safe(recordSubscriptionAction({ shopId, plan, months: Number(months), amount: parseMoney(amount), method: String(fd.get("method") ?? ""), reference: String(fd.get("reference") ?? "") }));
          if (!r.ok) return setMsg({ ok: false, text: r.error });
          setMsg({ ok: true, text: t("পেমেন্ট সেভ হয়েছে, মেয়াদ বেড়েছে") });
          form.reset();
          router.refresh();
        });
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">{t("প্যাকেজ")}</label>
          <select className="input" value={plan} onChange={(e) => { setPlan(e.target.value); refresh(e.target.value, months); }}>
            {PLANS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label">{t("মাস")}</label>
          <input className="input" inputMode="numeric" value={months} onChange={(e) => { setMonths(e.target.value); refresh(plan, e.target.value); }} />
        </div>
        <div>
          <label className="label">{t("টাকা")}</label>
          <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div>
          <label className="label">{t("মাধ্যম")}</label>
          <select name="method" className="input" defaultValue="bkash">
            {PAYMENT_METHODS.map((m) => <option key={m.id} value={m.label}>{m.label}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="label">{t("TrxID / রেফারেন্স")}</label>
        <input name="reference" className="input" placeholder={t("ঐচ্ছিক")} />
      </div>
      {msg && <p className={`rounded-lg p-2 text-sm ${msg.ok ? "bg-brand-50 text-brand-700" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? t("সেভ হচ্ছে...") : t("পেমেন্ট সেভ করুন")}</button>
    </form>
  );
}
