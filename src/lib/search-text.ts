import { normalizeDigits } from "./format";
import { fuzzyWordHit, hasBangla, productWords, toLatinWords } from "./bn-match";

// সার্চের লেখা ছোট হাতের, বাংলা অঙ্ক ইংরেজিতে, বাড়তি ফাঁকা বাদ। সার্ভার আর ব্রাউজার দুই জায়গাতেই চলে।
export function norm(s: string): string {
  // ফোনের কিবোর্ড অনেক সময় অদৃশ্য অক্ষর বসায়, সেগুলো বাদ
  return normalizeDigits(s).replace(/[\u200b-\u200d\u2060\ufeff]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

export function searchWords(q: string): { w: string; compact: string }[] {
  return norm(q)
    .replace(/[,;|]+/g, " ") // "hundle, handel" এর মতো কমা দিয়ে লেখা
    .split(" ")
    .filter(Boolean)
    .slice(0, 6)
    .map((w) => ({ w, compact: w.replace(/[\-./]/g, "") }));
}

// প্রতিটা শব্দ যেন কোথাও না কোথাও থাকে (যেকোনো ক্রমে), সার্ভারের searchWhere-এর মতোই
export function matchesAll(searchText: string, words: { w: string; compact: string }[]): boolean {
  return words.every(({ w, compact }) => searchText.includes(w) || (!!compact && compact !== w && searchText.includes(compact)));
}

type Searchable = { name: string; code: string | null; s: string; stock: number; isService: boolean };

const wordCache = new WeakMap<object, string[]>();
function pWords(p: Searchable): string[] {
  let w = wordCache.get(p);
  if (!w) {
    w = productWords(p.s);
    wordCache.set(p, w);
  }
  return w;
}

// "WD-40D" এর মতো নামে চিহ্ন বাদ দিয়েও মেলানো ("wd40" লিখলে)
const compactCache = new WeakMap<object, string>();
function compactOf(p: Searchable): string {
  let c = compactCache.get(p);
  if (c === undefined) {
    c = p.s.replace(/[\-./]/g, "");
    compactCache.set(p, c);
  }
  return c;
}

// সার্চের একটা শব্দের বিকল্প: বাংলায় লেখা হলে অভিধানের ইংরেজি বা উচ্চারণে ইংরেজি অক্ষর ("ব্রেক" → brake),
// ইংরেজি অক্ষরে লেখা হলে উচ্চারণে কাছাকাছিও চলে ("brek" → brake)
function wordForms(w: string): { exact: string[]; fuzzy: string[] } {
  if (hasBangla(w)) {
    const latin = toLatinWords(w);
    return { exact: latin.filter((x) => !x.startsWith("~") && x.length >= 2), fuzzy: latin.map((x) => (x.startsWith("~") ? x : x.length >= 4 ? "~" + x : x)) };
  }
  return { exact: [], fuzzy: /^[a-z]{3,}$/.test(w) ? ["~" + w] : [] };
}

// বড় সার্চ: প্রতিটা শব্দ আলাদা করে মেলানো (যেকোনো ক্রমে, শব্দের অংশও), বাংলা, ইংরেজি বা উচ্চারণে লেখা যেভাবেই হোক।
// সব শব্দ মিললে আগে, তারপর যত বেশি শব্দ মেলে; হুবহু মেলা বানান-কাছাকাছির আগে।
// "Brake Pad" লিখলে Brake Shoe, Brake Lever-ও আসে। একই রকম মিললে স্টক থাকা, বেশি স্টক আগে।
// সার্ভার আর ব্রাউজার দুই জায়গায় একই নিয়ম।
export function broadSearch<T extends Searchable>(items: Iterable<T>, q: string, limit = 200): T[] {
  const words = searchWords(q);
  if (!words.length) return [];
  const t = norm(q);
  const forms = words.map(({ w }) => wordForms(w));
  const scored: { p: T; tier: number; score: number; first: number }[] = [];
  for (const p of items) {
    let exact = 0;
    let fuzzy = 0;
    let fuzzyN = 0;
    let whole = 0;
    let first = 0;
    words.forEach(({ w, compact }, k) => {
      const usable = words.length === 1 || w.length >= 2;
      const f = forms[k];
      let ok = usable && (p.s.includes(w) || (!!compact && (compact !== w ? p.s.includes(compact) : false)) || (!!compact && compactOf(p).includes(compact)));
      if (!ok && f.exact.some((x) => p.s.includes(x))) ok = true;
      if (ok) {
        exact++;
        // পুরো শব্দ মিললে ("pad") শব্দের অংশ মেলার ("padel") চেয়ে একটু আগে
        if (pWords(p).includes(w)) whole += 0.1;
        if (k === 0) first = 1;
        return;
      }
      if (f.fuzzy.length) {
        // কতটা কাছাকাছি (০.৬৬-১), বেশি কাছের মাল আগে
        const best = Math.max(0, ...f.fuzzy.map((x) => fuzzyWordHit(x, pWords(p))));
        if (best > 0) {
          fuzzy += best;
          fuzzyN++;
          if (k === 0) first = 1;
        }
      }
    });
    if (!exact && !fuzzyN) continue;
    const all = exact + fuzzyN === words.length;
    const tier = (p.code ?? "").toLowerCase() === t ? 0 : exact === words.length && norm(p.name).startsWith(t) ? 1 : all ? 2 : 3;
    scored.push({ p, tier, score: exact + fuzzy * 0.8 + whole, first });
  }
  const has = (p: T) => (p.isService || p.stock > 0 ? 0 : 1);
  const qty = (p: T) => (p.isService ? 0 : p.stock);
  scored.sort(
    (a, b) =>
      a.tier - b.tier ||
      b.score - a.score ||
      b.first - a.first ||
      has(a.p) - has(b.p) ||
      qty(b.p) - qty(a.p) ||
      a.p.name.localeCompare(b.p.name, "bn"),
  );
  return scored.slice(0, limit).map((x) => x.p);
}

export const SEARCH_LIMIT = 200;
