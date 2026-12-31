"use client";

import { t } from "@/lib/i18n";
import { useTransition } from "react";
import { safe } from "@/lib/api-client";

// বাতিলের বোতাম: আগে নিশ্চিত করে, তারপর সার্ভার অ্যাকশন চালায়
export function VoidButton({
  action,
  label,
  confirmText,
  small,
}: {
  action: () => Promise<{ ok: true; data: unknown } | { ok: false; error: string }>;
  label: string;
  confirmText: string;
  small?: boolean;
}) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className={small ? "text-sm text-red-600 hover:underline disabled:opacity-50" : "btn-secondary text-red-600"}
      disabled={pending}
      onClick={() => {
        if (!confirm(confirmText)) return;
        start(async () => {
          const r = await safe(action());
          if (!r.ok) alert(r.error);
        });
      }}
    >
      {pending ? t("বাতিল হচ্ছে...") : label}
    </button>
  );
}
