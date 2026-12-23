"use client";

import { t } from "@/lib/i18n";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

// ক্যাটাগরি দিয়ে তালিকা ছাঁকা
export function CategoryFilter({ categories, value }: { categories: string[]; value: string }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  return (
    <select
      className="input w-auto"
      value={value}
      onChange={(e) => {
        const p = new URLSearchParams(sp.toString());
        if (e.target.value) p.set("cat", e.target.value);
        else p.delete("cat");
        p.delete("page");
        router.push(`${path}?${p.toString()}`);
      }}
      aria-label={t("ক্যাটাগরি")}
    >
      <option value="">{t("সব ক্যাটাগরি")}</option>
      {categories.map((c) => <option key={c} value={c}>{c}</option>)}
    </select>
  );
}
