"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { moneyInput, parseMoney, tk, toBn, todayDhaka } from "@/lib/format";
import { uuid, safe } from "@/lib/api-client";
import { PAYMENT_METHODS } from "@/lib/business-types";
import { recordPaymentAction } from "../actions";

// কাস্টমারের কাছ থেকে বাকি আদায়, বা সাপ্লায়ারকে টাকা দেওয়া
export function PaymentForm({ partyId, type, balance, canBackdate }: { partyId: string; type: "customer" | "supplier"; balance: number; canBackdate: boolean }) {
  const router = useRouter();
  const [key, setKey] = useState(uuid);
  const due = type === "customer" ? Math.max(0, balance) : Math.max(0, -balance);
  const [amount, setAmount] = useState("");
  const [discount, setDiscount] = useState("");
  const [method, setMethod] = useState("cash");
  const [date, setDate] = useState(todayDhaka());
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const after = due - parseMoney(amount) - parseMoney(discount);

  return (
    <div id="pay" className="card space-y-3 p-4">
      <div className="font-semibold">{type === "customer" ? "বাকি আদায়" : "সাপ্লায়ারকে টাকা দিন"}</div>
      <div className="grid grid-cols-2 gap-2">
        <div className="col-span-2 flex gap-2">
          <input className="input text-lg" inputMode="decimal" placeholder="টাকার অংক" value={amount} onChange={(e) => setAmount(e.target.value)} />
          {due > 0 && <button type="button" className="btn-secondary whitespace-nowrap text-sm" onClick={() => setAmount(moneyInput(due))}>পুরোটা</button>}
        </div>
        <select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
          {PAYMENT_METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
        <input className="input" inputMode="decimal" placeholder="ছাড় (ঐচ্ছিক)" value={discount} onChange={(e) => setDiscount(e.target.value)} />
        {canBackdate && <input type="date" className="input col-span-2" value={date} max={todayDhaka()} onChange={(e) => setDate(e.target.value)} />}
        <input className="input col-span-2" placeholder="নোট (ঐচ্ছিক)" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      {(amount || discount) && <p className="text-sm text-slate-600">এরপর {type === "customer" ? "পাওনা" : "দেনা"} থাকবে {tk(Math.max(0, after))}{after < 0 && ` (অগ্রিম ${tk(-after)})`}</p>}
      {msg && <p className={`text-sm ${msg.ok ? "text-brand-700" : "text-red-600"}`}>{msg.text}</p>}
      <button
        className="btn-primary w-full"
        disabled={pending || (!parseMoney(amount) && !parseMoney(discount))}
        onClick={() =>
          start(async () => {
            setMsg(null);
            const r = await safe(recordPaymentAction({ clientKey: key, partyId, amount: parseMoney(amount), discount: parseMoney(discount), method, date, note }));
            if (!r.ok) return setMsg({ ok: false, text: r.error });
            setMsg({ ok: true, text: `সেভ হয়েছে (রসিদ #${toBn(r.data.receiptNo)})` });
            setAmount("");
            setDiscount("");
            setNote("");
            setKey(uuid());
            router.refresh();
          })
        }
      >
        {pending ? "সেভ হচ্ছে..." : "সেভ"}
      </button>
    </div>
  );
}
