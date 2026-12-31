"use client";

import { usePathname } from "next/navigation";
import { useEffect, type RefObject } from "react";

// খোলা মেনু/তালিকা বন্ধ: বাইরে যেকোনো জায়গায় চাপলে (ফোনেও, তাই pointerdown), Esc চাপলে, পাতা সরালে বা অন্য পাতায় গেলে
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  const path = usePathname();
  useEffect(() => {
    if (open) close();
    // পাতা বদলালেই শুধু
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    const y = window.scrollY;
    const scroll = () => {
      if (Math.abs(window.scrollY - y) > 40) close();
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", scroll);
    };
  }, [open, ref, close]);
}
