"use client";

import { safe } from "@/lib/api-client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PLANS } from "@/lib/plans";
import { parseMoney, moneyInput } from "@/lib/format";
import { recordSubscriptionAction } from "../users/actions";

export function RecordForm({ shopId }: { shopId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState(PLANS[0].id);
  const [months, setMonths] = useState("1");
  const [amount, setAmount] = useState(moneyInput(PLANS[0].monthly));
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!open) return <button className="text-sm text-brand-700 underline" onClick={() => setOpen(true)}>পেমেন্ট লিখুন</button>;
  const refresh = (p: string, m: string) => setAmount(moneyInput((PLANS.find((x) => x.id === p)?.monthly ?? 0) * (Number(m) || 1)));
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const r = await safe(recordSubscriptionAction({ shopId, plan, months: Number(months), amount: parseMoney(amount), method: String(fd.get("method") ?? ""), reference: String(fd.get("reference") ?? "") }));
          if (!r.ok) return setMsg(r.error);
          setOpen(false);
          router.refresh();
        });
      }}
    >
      <select className="input w-auto py-1" value={plan} onChange={(e) => { setPlan(e.target.value); refresh(e.target.value, months); }}>
        {PLANS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
      </select>
      <input className="input w-16 py-1" value={months} onChange={(e) => { setMonths(e.target.value); refresh(plan, e.target.value); }} aria-label="মাস" />
      <input className="input w-24 py-1" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="টাকা" />
      <input name="method" className="input w-24 py-1" placeholder="মাধ্যম" />
      <input name="reference" className="input w-28 py-1" placeholder="TrxID" />
      <button className="btn-primary py-1" disabled={pending}>সেভ</button>
      {msg && <span className="text-sm text-red-600">{msg}</span>}
    </form>
  );
}
