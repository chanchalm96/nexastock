"use client";

// দোকানের প্রোডাক্ট তালিকা ব্রাউজারে (IndexedDB) রাখা থাকে, তাই বিক্রি/কেনার স্ক্রিনে সার্চ
// নেট ছাড়াই সাথে সাথে হয়। পেছনে মাঝে মাঝে সার্ভার থেকে শুধু বদলানো প্রোডাক্টগুলো এনে মেলানো হয়।
import { matchesAll, norm, searchWords } from "./search-text";
import { hasBangla, productWords, rankProducts } from "./bn-match";

export type CachedProduct = {
  id: string;
  name: string;
  code: string | null;
  unit: string;
  salePrice: number;
  wholesalePrice?: number | null;
  discount?: number | null;
  discountPct?: boolean;
  mrp?: number | null;
  purchasePrice?: number;
  stock: number;
  isService: boolean;
  active: boolean;
  info: string;
  s: string; // সার্চের লেখা
};

type Stored = { at: string; items: CachedProduct[] };

const DB = "nexastock";
const STORE = "kv";
// সার্ভারের ঘড়ি আর ট্রানজেকশনের দেরির জন্য একটু আগে থেকে আনা
const OVERLAP_MS = 2 * 60 * 1000;
const STALE_MS = 30 * 1000;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const r = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
    r.onsuccess = () => resolve(r.result as T | undefined);
    r.onerror = () => reject(r.error);
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// দোকান আর কেনা দাম দেখার অনুমতি অনুযায়ী আলাদা তালিকা (লেআউটে রাখা ট্যাগ থেকে)
function cacheKey(): string | null {
  if (typeof document === "undefined") return null;
  const el = document.getElementById("nx-ctx");
  const shop = el?.dataset.shop;
  return shop ? `products:v3:${shop}:${el?.dataset.cost ?? "0"}` : null;
}

const state: { key: string | null; items: Map<string, CachedProduct>; at: string | null; loaded: boolean; syncing: Promise<void> | null; lastSync: number } = {
  key: null,
  items: new Map(),
  at: null,
  loaded: false,
  syncing: null,
  lastSync: 0,
};
const listeners = new Set<() => void>();

export function onCatalogChange(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function catalogReady() {
  return state.loaded && state.at !== null;
}

async function loadFromDisk(key: string) {
  if (state.key === key && state.loaded) return;
  state.key = key;
  state.items = new Map();
  state.at = null;
  try {
    const saved = await idbGet<Stored>(key);
    if (saved?.items) {
      for (const p of saved.items) state.items.set(p.id, p);
      state.at = saved.at;
    }
  } catch {
    /* IndexedDB না থাকলে শুধু মেমোরিতে */
  }
  state.loaded = true;
  listeners.forEach((f) => f());
}

// সার্ভার থেকে নতুন/বদলানো প্রোডাক্ট এনে মেলানো। force না দিলে ৩০ সেকেন্ডের মধ্যে আবার আনে না।
export function syncCatalog(force = false): Promise<void> {
  const key = cacheKey();
  if (!key) return Promise.resolve();
  if (state.syncing) return state.syncing;
  if (!force && state.key === key && Date.now() - state.lastSync < STALE_MS) return Promise.resolve();
  state.syncing = (async () => {
    try {
      await loadFromDisk(key);
      const since = state.at ? new Date(new Date(state.at).getTime() - OVERLAP_MS).toISOString() : null;
      const r = await fetch(`/api/products/catalog${since ? `?since=${encodeURIComponent(since)}` : ""}`, { cache: "no-store" });
      if (!r.ok) return;
      const data = (await r.json()) as { at: string; full: boolean; items: CachedProduct[] };
      if (data.full) state.items = new Map();
      for (const p of data.items) {
        if (p.active) state.items.set(p.id, p);
        else state.items.delete(p.id);
      }
      state.at = data.at;
      state.lastSync = Date.now();
      listeners.forEach((f) => f());
      idbSet(key, { at: data.at, items: [...state.items.values()] } satisfies Stored).catch(() => {});
    } catch {
      /* নেট নেই: যা রাখা আছে তা দিয়েই সার্চ চলবে */
    } finally {
      state.syncing = null;
    }
  })();
  return state.syncing;
}

// নেট ছাড়া সার্চ: নাম, কোড, বাড়তি ঘর; সার্ভারের মতো একই নিয়মে ক্রম
export function searchCatalog(q: string, limit = 12): CachedProduct[] {
  const words = searchWords(q);
  if (!words.length) return [];
  const t = norm(q);
  const out: CachedProduct[] = [];
  for (const p of state.items.values()) if (matchesAll(p.s, words)) out.push(p);
  const rank = (p: CachedProduct) => ((p.code ?? "").toLowerCase() === t ? 0 : norm(p.name).startsWith(t) ? 1 : 2);
  // একই রকম মিললে যেটার স্টক আছে, বেশি স্টক আগে; স্টক শেষ হলে শেষে
  const has = (p: CachedProduct) => (p.isService || p.stock > 0 ? 0 : 1);
  const qty = (p: CachedProduct) => (p.isService ? 0 : p.stock);
  out.sort((a, b) => rank(a) - rank(b) || has(a) - has(b) || qty(b) - qty(a) || a.name.localeCompare(b.name, "bn"));
  // বাংলায় লিখলে ("ব্রেক প্যাড") ইংরেজি নামের প্রোডাক্টও কাছাকাছি মিলিয়ে দেখানো
  if (out.length < limit && hasBangla(q)) {
    const have = new Set(out.map((p) => p.id));
    const more = rankProducts(q, [...state.items.values()], wordsOf, { limit: limit - out.length + have.size, min: 0.6 });
    for (const m of more) if (!have.has(m.item.id)) out.push(m.item);
  }
  return out.slice(0, limit);
}

const wordCache = new WeakMap<CachedProduct, string[]>();
function wordsOf(p: CachedProduct): string[] {
  let w = wordCache.get(p);
  if (!w) {
    w = productWords(p.s);
    wordCache.set(p, w);
  }
  return w;
}
