"use client";

import { postJson } from "@/lib/api-client";
import { syncCatalog } from "@/lib/product-cache";

// নেট ছাড়া করা বিক্রি ফোনে জমা থাকে, নেট এলে নিজে থেকে সার্ভারে যায়।
// একই clientKey দিয়ে পাঠানো হয়, তাই আগে পৌঁছে গিয়ে থাকলেও সার্ভার দুইবার সেভ করে না।

export type OutboxSale = {
  clientKey: string;
  body: Record<string, unknown> & { items: { productId: string; qty: number }[] };
  createdAt: string; // ফোনে সেভ করার সময়
  total: number;
  due: number;
  partyName: string | null;
  names: string[]; // লাইনের মালের নাম, তালিকায় দেখাতে
  draft?: unknown; // বিক্রির পাতার পুরো ড্রাফট, আটকে গেলে খুলে ঠিক করতে
  status: "waiting" | "failed";
  error?: string;
  tries: number;
};

const EVENT = "nx:outbox";

function ctxKey(): string | null {
  if (typeof document === "undefined") return null;
  const el = document.getElementById("nx-ctx");
  const shop = el?.dataset.shop;
  const user = el?.dataset.user;
  return shop && user ? `nx:outbox:${shop}:${user}` : null;
}

export function outboxList(): OutboxSale[] {
  const k = ctxKey();
  if (!k) return [];
  try {
    const v = JSON.parse(localStorage.getItem(k) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function write(list: OutboxSale[]) {
  const k = ctxKey();
  if (!k) return;
  localStorage.setItem(k, JSON.stringify(list));
  window.dispatchEvent(new Event(EVENT));
}

export function onOutboxChange(fn: () => void) {
  const h = (e: Event) => {
    if (e.type === EVENT || (e as StorageEvent).key?.startsWith("nx:outbox:")) fn();
  };
  window.addEventListener(EVENT, h);
  window.addEventListener("storage", h);
  return () => {
    window.removeEventListener(EVENT, h);
    window.removeEventListener("storage", h);
  };
}

// ফোনে জমা রাখা গেল কিনা (localStorage না থাকলে false)
export function addToOutbox(s: Omit<OutboxSale, "status" | "tries">): boolean {
  if (!ctxKey()) return false;
  try {
    const list = outboxList().filter((x) => x.clientKey !== s.clientKey);
    list.push({ ...s, status: "waiting", tries: 0 });
    write(list);
    return true;
  } catch {
    return false;
  }
}

export function removeFromOutbox(clientKey: string) {
  write(outboxList().filter((x) => x.clientKey !== clientKey));
}

// জমা থাকা বিক্রিতে কোন মাল কতটা গেছে: স্টক দেখাতে আর আটকাতে কাজে লাগে
export function outboxQty(): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of outboxList()) for (const i of s.body.items) m.set(i.productId, (m.get(i.productId) ?? 0) + Number(i.qty || 0));
  return m;
}

let flushing: Promise<{ sent: number }> | null = null;

// জমা বিক্রি একটা একটা করে পাঠানো। নেট না থাকলে রেখে দেয়; সার্ভার না মানলে কারণসহ "আটকে আছে"।
export function flushOutbox(): Promise<{ sent: number }> {
  if (flushing) return flushing;
  flushing = (async () => {
    let sent = 0;
    for (const s of outboxList()) {
      if (s.status === "failed") continue;
      const r = await postJson<{ id: string }>("/api/sales", s.body, 25000);
      const now = outboxList();
      const i = now.findIndex((x) => x.clientKey === s.clientKey);
      if (i < 0) continue;
      if (r.ok) {
        now.splice(i, 1);
        sent++;
        write(now);
        continue;
      }
      if (r.network) {
        now[i] = { ...now[i], tries: now[i].tries + 1 };
        write(now);
        break; // নেট নেই, পরে আবার
      }
      if (r.error === "আবার লগইন করুন") break; // লগইন ফিরলে আবার চেষ্টা
      now[i] = { ...now[i], status: "failed", error: r.error, tries: now[i].tries + 1 };
      write(now);
    }
    if (sent) syncCatalog(true); // স্টক বদলেছে
    return { sent };
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

// আটকে থাকা বিক্রি বিক্রির পাতায় ফিরিয়ে নেওয়া, ঠিক করে আবার সেভ করতে।
// পাতায় অন্য অসম্পূর্ণ বিক্রি থাকলে কিছু বদলায় না (false)।
export function reopenInSaleScreen(clientKey: string): boolean {
  const el = document.getElementById("nx-ctx");
  const shop = el?.dataset.shop;
  const user = el?.dataset.user;
  const s = outboxList().find((x) => x.clientKey === clientKey);
  if (!shop || !user || !s?.draft) return false;
  const dk = `nx:sale-draft:${shop}:${user}`;
  try {
    const cur = JSON.parse(localStorage.getItem(dk) ?? "null");
    if (cur?.lines?.length) return false;
    localStorage.setItem(dk, JSON.stringify({ ...(s.draft as object), updatedAt: Date.now() }));
  } catch {
    return false;
  }
  removeFromOutbox(clientKey);
  return true;
}

// আটকে থাকা বিক্রি আবার চেষ্টার জন্য ছাড়া
export function retryOutbox(clientKey: string) {
  write(outboxList().map((x) => (x.clientKey === clientKey ? { ...x, status: "waiting", error: undefined } : x)));
  return flushOutbox();
}
