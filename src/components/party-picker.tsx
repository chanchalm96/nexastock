"use client";

import { t as tr } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";
import { money, tk } from "@/lib/format";
import { createPartyAction } from "@/app/(app)/parties/actions";
import { searchCachedParties } from "@/lib/party-cache";

export type PickedParty = { id: string; name: string; phone: string | null; balance: number; type: string };

export function balanceText(b: number) {
  if (b > 0) return tr("পাওনা {0}", tk(b));
  if (b < 0) return tr("দেনা {0}", tk(-b));
  return tr("বাকি নেই");
}

export function PartyPicker({ type, value, onChange, placeholder, emptyChip, attention }: {
  type: "customer" | "supplier";
  value: PickedParty | null;
  onChange: (p: PickedParty | null) => void;
  placeholder?: string;
  emptyChip?: string; // কাউকে না বাছলে যা দেখায়, যেমন "নগদ বিক্রি"
  attention?: boolean; // কাস্টমার বাছা দরকার (যেমন বাকিতে বিক্রি)
}) {
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<PickedParty[]>([]);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const label = type === "customer" ? tr("কাস্টমার") : tr("সাপ্লায়ার");

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      // নেট না থাকলে ফোনে রাখা তালিকা থেকে
      if (!navigator.onLine) return setItems(searchCachedParties(type, q));
      try {
        const r = await fetch(`/api/parties/search?type=${type}&q=${encodeURIComponent(q)}`);
        if (r.ok) setItems(await r.json());
        else setItems(searchCachedParties(type, q));
      } catch {
        setItems(searchCachedParties(type, q));
      }
    }, 150);
    return () => clearTimeout(t);
  }, [q, open, type]);

  if (value) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-brand-500 bg-brand-50 px-3 py-2">
        <div className="min-w-0">
          <div className="font-medium">{value.name}</div>
          <div className="text-xs text-slate-600">{[value.phone, balanceText(value.balance)].filter(Boolean).join(" · ")}</div>
        </div>
        {emptyChip ? (
          <button type="button" className="flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-sm text-slate-600 hover:bg-white" onClick={() => onChange(null)} title={tr("কাস্টমার সরিয়ে {0}", emptyChip)}>
            <span aria-hidden>✕</span> {emptyChip}
          </button>
        ) : (
          <button type="button" className="text-sm text-slate-500 underline" onClick={() => onChange(null)}>{tr("বদলান")}</button>
        )}
      </div>
    );
  }

  if (adding) {
    return (
      <div className="space-y-2 rounded-lg border border-slate-300 p-3">
        <div className="text-sm font-medium">{tr("নতুন")} {label}</div>
        <input ref={nameRef} className="input" placeholder={tr("নাম")} defaultValue={q} autoFocus />
        <input ref={phoneRef} className="input" placeholder={tr("মোবাইল (ঐচ্ছিক)")} inputMode="tel" />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex gap-2">
          <button
            type="button"
            className="btn-primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              const r = await createPartyAction({ type, name: nameRef.current?.value ?? "", phone: phoneRef.current?.value ?? "" });
              setBusy(false);
              if (!r.ok) return setError(r.error);
              onChange(r.data);
              setAdding(false);
              setSearching(false);
              setQ("");
            }}
          >
            {busy ? tr("সেভ হচ্ছে...") : tr("সেভ")}
          </button>
          <button type="button" className="btn-secondary" onClick={() => setAdding(false)}>{tr("বাতিল")}</button>
        </div>
      </div>
    );
  }

  if (emptyChip && !searching) {
    return (
      <button
        type="button"
        className={`input flex w-full items-center gap-2 text-left ${attention ? "border-amber-500 ring-2 ring-amber-200" : ""}`}
        onClick={() => {
          setSearching(true);
          setOpen(true);
        }}
      >
        <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-sm font-medium text-ink-900">{emptyChip}</span>
        <span className="truncate text-sm text-slate-500">{tr("কাস্টমার লাগলে চাপ দিয়ে খুঁজুন")}</span>
      </button>
    );
  }

  return (
    <div className="relative">
      <input
        className={`input ${attention ? "border-amber-500 ring-2 ring-amber-200" : ""}`}
        value={q}
        autoFocus={!!emptyChip}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() =>
          setTimeout(() => {
            setOpen(false);
            if (emptyChip && !q) setSearching(false);
          }, 150)
        }
        onKeyDown={(e) => {
          if (e.key === "Escape" && emptyChip) {
            setQ("");
            setSearching(false);
          }
        }}
        placeholder={placeholder ?? tr("{0} খুঁজুন (নাম বা ফোন)", label)}
      />
      {open && (
        <div className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
          {items.map((p) => (
            <button
              type="button"
              key={p.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(p);
                setQ("");
                setOpen(false);
                setSearching(false);
              }}
              className="flex w-full justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50"
            >
              <span>
                {p.name} <span className="text-xs text-slate-500">{p.phone}</span>
              </span>
              <span className={`text-xs ${p.balance > 0 ? "text-amber-700" : p.balance < 0 ? "text-red-600" : "text-slate-400"}`}>
                {p.balance ? tr("{0} ৳{1}", p.balance > 0 ? tr("পাওনা") : tr("দেনা"), money(Math.abs(p.balance))) : ""}
              </span>
            </button>
          ))}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setAdding(true);
              setOpen(false);
            }}
            className="w-full border-t border-slate-100 px-3 py-2 text-left font-medium text-brand-700 hover:bg-slate-50"
          >
            {tr("+ নতুন")} {label}{q ? `: "${q}"` : ""}
          </button>
        </div>
      )}
    </div>
  );
}
