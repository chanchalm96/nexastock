"use client";

import { t } from "@/lib/i18n";
import { safe } from "@/lib/api-client";
import { useTransition } from "react";
import { voidSaleAction } from "../actions";

export function VoidButton({ id, menu = false }: { id: string; menu?: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      className={menu ? "block w-full px-3 py-2 text-left text-sm text-red-600 hover:bg-slate-50" : "btn-secondary text-red-600"}
      disabled={pending}
      onClick={() => {
        if (!confirm(t("বিক্রিটা বাতিল করবেন? স্টক, টাকা আর কাস্টমারের বাকি আগের অবস্থায় ফিরে যাবে। এটা ফেরানো যাবে না।"))) return;
        start(async () => {
          const r = await safe(voidSaleAction(id));
          if (!r.ok) alert(r.error);
        });
      }}
    >
      {pending ? t("বাতিল হচ্ছে...") : t("বিক্রি বাতিল")}
    </button>
  );
}
