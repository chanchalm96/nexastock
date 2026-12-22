"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { parseMoney, todayDhaka } from "@/lib/format";
import { uuid, safe } from "@/lib/api-client";
import { PAYMENT_METHODS } from "@/lib/business-types";
import { addExpenseCategoryAction, createExpenseAction } from "./actions";

export function ExpenseForm({ categories }: { categories: { id: string; name: string }[] }) {
  const router = useRouter();
  const [cats, setCats] = useState(categories);
  const [key, setKey] = useState(uuid);
  const [cat, setCat] = useState(categories[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [date, setDate] = useState(todayDhaka());
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="card space-y-3 p-4">
      <div className="font-semibold">খরচ লিখুন</div>
      <div className="flex gap-2">
        <select className="input" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">— খাত —</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button
          className="btn-secondary px-3"
          title="নতুন খাত"
          onClick={async () => {
            const name = prompt("নতুন খরচের খাত");
            if (!name) return;
            const r = await safe(addExpenseCategoryAction(name));
            if (!r.ok) return setMsg({ ok: false, text: r.error });
            setCats([...cats, r.data]);
            setCat(r.data.id);
          }}
        >
          +
        </button>
      </div>
      <input className="input text-lg" inputMode="decimal" placeholder="টাকা" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <div className="grid grid-cols-2 gap-2">
        <select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
          {PAYMENT_METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
        <input type="date" className="input" value={date} max={todayDhaka()} onChange={(e) => setDate(e.target.value)} />
      </div>
      <input className="input" placeholder="বিবরণ (ঐচ্ছিক)" value={note} onChange={(e) => setNote(e.target.value)} />
      {msg && <p className={`text-sm ${msg.ok ? "text-brand-700" : "text-red-600"}`}>{msg.text}</p>}
      <button
        className="btn-primary w-full"
        disabled={pending || !parseMoney(amount)}
        onClick={() =>
          start(async () => {
            const r = await safe(createExpenseAction({ clientKey: key, categoryId: cat || null, amount: parseMoney(amount), method, date, note }));
            if (!r.ok) return setMsg({ ok: false, text: r.error });
            setMsg({ ok: true, text: "খরচ সেভ হয়েছে" });
            setAmount("");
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
