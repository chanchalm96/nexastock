"use client";

import { t as tr } from "@/lib/i18n";
import { safe } from "@/lib/api-client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { parseMoney } from "@/lib/format";
import { createPartyAction, updatePartyAction } from "./actions";

export function PartyForm({ initial, defaultType = "customer", allowSupplier }: {
  initial?: { id: string; type: "customer" | "supplier"; name: string; phone: string | null; address: string | null };
  defaultType?: "customer" | "supplier";
  allowSupplier: boolean;
}) {
  const router = useRouter();
  const [type, setType] = useState(initial?.type ?? defaultType);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [pending, start] = useTransition();
  return (
    <form
      className="card max-w-xl space-y-4 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setError(null);
        setOk(false);
        start(async () => {
          const data = { type, name: String(fd.get("name")), phone: String(fd.get("phone") ?? ""), address: String(fd.get("address") ?? "") };
          if (initial) {
            const r = await safe(updatePartyAction(initial.id, data));
            if (!r.ok) return setError(r.error);
            setOk(true);
            router.refresh();
          } else {
            const r = await safe(createPartyAction({ ...data, opening: parseMoney(String(fd.get("opening") ?? "")) }));
            if (!r.ok) return setError(r.error);
            router.push(`/parties/${r.data.id}`);
          }
        });
      }}
    >
      {!initial && (
        <div className="flex gap-2">
          {(["customer", "supplier"] as const).filter((t) => t === "customer" || allowSupplier).map((t) => (
            <button key={t} type="button" onClick={() => setType(t)} className={`flex-1 rounded-lg border px-3 py-2 ${type === t ? "border-brand-500 bg-brand-50 font-medium text-brand-700" : "border-slate-300"}`}>
              {t === "customer" ? tr("কাস্টমার") : tr("সাপ্লায়ার")}
            </button>
          ))}
        </div>
      )}
      <div>
        <label className="label">{tr("নাম *")}</label>
        <input name="name" className="input" defaultValue={initial?.name} required autoFocus={!initial} />
      </div>
      <div>
        <label className="label">{tr("মোবাইল")}</label>
        <input name="phone" className="input" inputMode="tel" defaultValue={initial?.phone ?? ""} />
      </div>
      <div>
        <label className="label">{tr("ঠিকানা")}</label>
        <input name="address" className="input" defaultValue={initial?.address ?? ""} />
      </div>
      {!initial && (
        <div>
          <label className="label">{type === "customer" ? tr("আগের পাওনা (কাস্টমার আপনার কাছে কত বাকি রেখেছে)") : tr("আগের দেনা (সাপ্লায়ার আপনার কাছে কত পাবে)")}</label>
          <input name="opening" className="input" inputMode="decimal" placeholder={tr("০")} />
        </div>
      )}
      {error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      {ok && <p className="text-sm text-brand-700">{tr("সেভ হয়েছে")}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? tr("সেভ হচ্ছে...") : tr("সেভ")}</button>
    </form>
  );
}
