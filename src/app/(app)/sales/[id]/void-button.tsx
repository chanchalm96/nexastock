"use client";

import { safe } from "@/lib/api-client";
import { useTransition } from "react";
import { voidSaleAction } from "../actions";

export function VoidButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      className="btn-secondary text-red-600"
      disabled={pending}
      onClick={() => {
        if (!confirm("বিক্রিটা বাতিল করবেন? স্টক, টাকা আর কাস্টমারের বাকি আগের অবস্থায় ফিরে যাবে। এটা ফেরানো যাবে না।")) return;
        start(async () => {
          const r = await safe(voidSaleAction(id));
          if (!r.ok) alert(r.error);
        });
      }}
    >
      {pending ? "বাতিল হচ্ছে..." : "বিক্রি বাতিল"}
    </button>
  );
}
