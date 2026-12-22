"use client";

import { safe } from "@/lib/api-client";
import { useState, useTransition } from "react";
import type { ShopSettings } from "@/db/schema";
import { addCategoryAction, addFieldAction, deleteCategoryAction, saveShopAction, updateFieldAction } from "./actions";

function useAction() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  function go(fn: () => Promise<{ ok: true } | { ok: false; error: string }>, okText = "সেভ হয়েছে") {
    setMsg(null);
    start(async () => {
      const r = await fn();
      setMsg(r.ok ? { ok: true, text: okText } : { ok: false, text: r.error });
    });
  }
  const note = msg && <p className={`text-sm ${msg.ok ? "text-brand-700" : "text-red-600"}`}>{msg.text}</p>;
  return { pending, go, note };
}

export function ShopForm({ shop }: { shop: { name: string; phone: string | null; address: string | null; settings: ShopSettings } }) {
  const { pending, go, note } = useAction();
  return (
    <form
      className="card space-y-4 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        go(() =>
          saveShopAction({
            name: String(fd.get("name")),
            phone: String(fd.get("phone") ?? ""),
            address: String(fd.get("address") ?? ""),
            settings: {
              printSize: fd.get("printSize") as ShopSettings["printSize"],
              invoiceFooter: String(fd.get("invoiceFooter") ?? ""),
            },
          }),
        );
      }}
    >
      <div className="font-semibold">দোকানের তথ্য ও প্রিন্ট</div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">দোকানের নাম</label>
          <input name="name" className="input" defaultValue={shop.name} required />
        </div>
        <div>
          <label className="label">ফোন (রসিদে দেখাবে)</label>
          <input name="phone" className="input" defaultValue={shop.phone ?? ""} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">ঠিকানা (রসিদে দেখাবে)</label>
          <input name="address" className="input" defaultValue={shop.address ?? ""} />
        </div>
        <div>
          <label className="label">রসিদ প্রিন্টের মাপ</label>
          <select name="printSize" className="input" defaultValue={shop.settings.printSize ?? "80mm"}>
            <option value="80mm">থার্মাল ৮০ মিমি</option>
            <option value="58mm">থার্মাল ৫৮ মিমি</option>
            <option value="a4">সাধারণ প্রিন্টার (A4)</option>
          </select>
        </div>
        <div>
          <label className="label">রসিদের নিচের লেখা</label>
          <input name="invoiceFooter" className="input" defaultValue={shop.settings.invoiceFooter ?? ""} placeholder="যেমন: বিক্রিত মাল ফেরত নেওয়া হয় না" />
        </div>
      </div>
      {note}
      <button className="btn-primary" disabled={pending}>{pending ? "সেভ হচ্ছে..." : "সেভ"}</button>
    </form>
  );
}

type Field = { id: string; label: string; type: string; searchable: boolean; showInList: boolean; active: boolean };
const TYPE_LABEL: Record<string, string> = { text: "লেখা", number: "সংখ্যা", date: "তারিখ", select: "তালিকা থেকে বাছাই" };

export function FieldsForm({ fields }: { fields: Field[] }) {
  const { pending, go, note } = useAction();
  const [type, setType] = useState("text");
  return (
    <div className="card p-4">
      <div className="font-semibold">প্রোডাক্টের বাড়তি ঘর</div>
      <p className="mb-3 text-sm text-slate-500">আপনার দোকানে প্রোডাক্টের যে তথ্য লাগে (যেমন পার্টস নম্বর, সাইজ, রং, মেয়াদ)। "সার্চে" চালু থাকলে এই ঘরের লেখা দিয়েও প্রোডাক্ট খোঁজা যাবে।</p>
      <div className="space-y-2">
        {fields.map((f) => (
          <div key={f.id} className={`flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 p-2 ${f.active ? "" : "opacity-50"}`}>
            <input
              className="input w-44 py-1"
              defaultValue={f.label}
              onBlur={(e) => e.target.value.trim() && e.target.value !== f.label && go(() => updateFieldAction(f.id, { label: e.target.value }))}
            />
            <span className="text-xs text-slate-500">{TYPE_LABEL[f.type] ?? f.type}</span>
            <label className="flex items-center gap-1 text-sm">
              <input type="checkbox" defaultChecked={f.searchable} onChange={(e) => go(() => updateFieldAction(f.id, { searchable: e.target.checked }))} /> সার্চে
            </label>
            <label className="flex items-center gap-1 text-sm">
              <input type="checkbox" defaultChecked={f.showInList} onChange={(e) => go(() => updateFieldAction(f.id, { showInList: e.target.checked }))} /> তালিকায় দেখাবে
            </label>
            <button className="ml-auto text-sm text-slate-600 underline" onClick={() => go(() => updateFieldAction(f.id, { active: !f.active }))}>
              {f.active ? "বন্ধ করুন" : "চালু করুন"}
            </button>
          </div>
        ))}
        {fields.length === 0 && <p className="text-sm text-slate-500">কোনো বাড়তি ঘর নেই।</p>}
      </div>
      <form
        className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-200 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const form = e.currentTarget;
          const options = String(fd.get("options") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
          go(async () => {
            const r = await safe(addFieldAction({ label: String(fd.get("label")), type: type as "text", searchable: fd.get("searchable") === "on", options }));
            if (r.ok) form.reset();
            return r;
          }, "ঘর যোগ হয়েছে");
        }}
      >
        <div>
          <label className="label">নতুন ঘরের নাম</label>
          <input name="label" className="input" required placeholder="যেমন: মডেল" />
        </div>
        <div>
          <label className="label">ধরন</label>
          <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
            {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {type === "select" && (
          <div>
            <label className="label">বাছাইয়ের অপশন (কমা দিয়ে)</label>
            <input name="options" className="input" placeholder="আসল, কপি" />
          </div>
        )}
        <label className="flex items-center gap-1 pb-2 text-sm"><input type="checkbox" name="searchable" defaultChecked /> সার্চে</label>
        <button className="btn-secondary" disabled={pending}>যোগ করুন</button>
      </form>
      <div className="mt-2">{note}</div>
    </div>
  );
}

export function CategoriesForm({ categories }: { categories: { id: string; name: string }[] }) {
  const { pending, go, note } = useAction();
  return (
    <div className="card p-4">
      <div className="mb-3 font-semibold">প্রোডাক্টের ক্যাটাগরি</div>
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <span key={c.id} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-sm">
            {c.name}
            <button
              className="text-slate-400 hover:text-red-600"
              title="মুছুন"
              onClick={() => confirm(`"${c.name}" ক্যাটাগরি মুছবেন? প্রোডাক্টগুলো থেকে যাবে, শুধু ক্যাটাগরি খালি হবে।`) && go(() => deleteCategoryAction(c.id), "মুছে ফেলা হয়েছে")}
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const name = String(new FormData(form).get("name"));
          go(async () => {
            const r = await safe(addCategoryAction(name));
            if (r.ok) form.reset();
            return r;
          }, "যোগ হয়েছে");
        }}
      >
        <input name="name" className="input max-w-xs" placeholder="নতুন ক্যাটাগরি" required />
        <button className="btn-secondary" disabled={pending}>যোগ করুন</button>
      </form>
      <div className="mt-2">{note}</div>
    </div>
  );
}
