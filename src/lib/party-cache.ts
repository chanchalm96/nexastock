"use client";

import type { PickedParty } from "@/components/party-picker";

// কাস্টমার/সাপ্লায়ারের তালিকা ফোনে রাখা, যাতে নেট ছাড়াও বিক্রিতে কাস্টমার বাছা যায়।
// ব্যালান্স শেষবার নেট থাকার সময়ের।
const STALE_MS = 5 * 60 * 1000;

function key(): string | null {
  if (typeof document === "undefined") return null;
  const shop = document.getElementById("nx-ctx")?.dataset.shop;
  return shop ? `nx:parties:${shop}` : null;
}

type Stored = { at: number; items: PickedParty[] };

function load(): Stored | null {
  const k = key();
  if (!k) return null;
  try {
    return JSON.parse(localStorage.getItem(k) ?? "null");
  } catch {
    return null;
  }
}

let syncing: Promise<void> | null = null;

export function syncParties(force = false): Promise<void> {
  const k = key();
  if (!k) return Promise.resolve();
  const old = load();
  if (!force && old && Date.now() - old.at < STALE_MS) return Promise.resolve();
  if (syncing) return syncing;
  syncing = (async () => {
    try {
      const r = await fetch("/api/parties/catalog", { cache: "no-store" });
      if (!r.ok) return;
      const d = (await r.json()) as { items: PickedParty[] };
      localStorage.setItem(k, JSON.stringify({ at: Date.now(), items: d.items } satisfies Stored));
    } catch {
      /* নেট নেই */
    } finally {
      syncing = null;
    }
  })();
  return syncing;
}

const fold = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

// নেট না থাকলে ফোনের তালিকা থেকে খোঁজা: নাম বা মোবাইলের যেকোনো অংশ
export function searchCachedParties(type: string, q: string, limit = 10): PickedParty[] {
  const items = load()?.items ?? [];
  const words = fold(q).split(" ").filter(Boolean);
  const digits = q.replace(/\D/g, "");
  return items
    .filter((p) => p.type === type)
    .filter((p) => {
      if (!words.length) return true;
      const name = fold(p.name);
      if (words.every((w) => name.includes(w))) return true;
      return digits.length >= 3 && (p.phone ?? "").replace(/\D/g, "").includes(digits);
    })
    .slice(0, limit);
}
