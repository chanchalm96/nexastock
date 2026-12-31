"use client";

import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import { tk } from "@/lib/format";
import { cachedProduct, catalogReady, onCatalogChange } from "@/lib/product-cache";
import type { PickedProduct } from "./product-picker";

// বেশি বিক্রি হওয়া মাল এক চাপে (ফোনের তালিকা থেকে দাম/স্টক, তাই নেট লাগে না)
export function TopPicks({ ids, onPick }: { ids: string[]; onPick: (p: PickedProduct) => void }) {
  const [, setVer] = useState(0);
  useEffect(() => {
    const off = onCatalogChange(() => setVer((v) => v + 1));
    return () => void off();
  }, []);
  if (!ids.length || !catalogReady()) return null;
  const items = ids.map((id) => cachedProduct(id)).filter((p): p is NonNullable<typeof p> => !!p && p.active);
  if (!items.length) return null;
  return (
    <div className="no-print flex items-center gap-2 overflow-x-auto px-3 pb-3 [scrollbar-width:none]">
      <span className="shrink-0 text-xs text-slate-500">{t("বেশি বিক্রি:")}</span>
      {items.map((p) => (
        <button key={p.id} type="button" onClick={() => onPick(p)} className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm hover:border-brand-400 hover:bg-brand-50">
          <span className="max-w-[12rem] truncate align-middle">{p.name}</span>
          <span className="ml-1.5 text-xs text-slate-500">{tk(p.salePrice)}</span>
        </button>
      ))}
    </div>
  );
}
