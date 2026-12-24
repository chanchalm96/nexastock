// বাংলায় লেখা নাম (খাতা বা সার্চ) ইংরেজি নামের প্রোডাক্টের সাথে মেলানো।
// ধাপ: চেনা শব্দ অভিধান থেকে ইংরেজি, বাকিটা উচ্চারণ ধরে ইংরেজি অক্ষরে; তারপর প্রতিটা শব্দ কাছাকাছি মিলিয়ে নম্বর।
// সার্ভার আর ব্রাউজার দুই জায়গাতেই চলে, ডাটাবেস লাগে না।

const BN = /[\u0980-\u09FF]/;
export const hasBangla = (s: string) => BN.test(s);

// দোকানদার যেভাবে লেখে, তার চেনা শব্দ (শেষের ":" বা "." বাদ দিয়ে মেলে)
const DICT_ENTRIES: [string, string][] = [
  ["সু", "suzuki"], ["সুজুকি", "suzuki"], ["সুজুকী", "suzuki"], ["ইয়া", "yamaha"], ["ইয়াম", "yamaha"], ["ইয়ামা", "yamaha"],
  ["ইয়ামাহা", "yamaha"], ["হো", "honda"], ["হোন্ডা", "honda"], ["বাজাজ", "bajaj"], ["টিভিএস", "tvs"], ["হিরো", "hero"],
  ["রানার", "runner"], ["ওয়ালটন", "walton"], ["লিফান", "lifan"], ["এমটি", "mt"], ["এম", "m"], ["আর", "r"],
  ["এফজেড", "fz"], ["এফ", "f"], ["জিক্সার", "gixxer"], ["জিকসার", "gixxer"], ["পালসার", "pulsar"], ["ডিসকভার", "discover"],
  ["ডিসকোভার", "discover"], ["এপাচি", "apache"], ["অ্যাপাচি", "apache"], ["আপাচি", "apache"], ["আরটিআর", "rtr"], ["হায়াতে", "hayate"],
  ["হাঙ্ক", "hunk"], ["হাংক", "hunk"], ["গ্লামার", "glamour"], ["প্লাটিনা", "platina"], ["ফেজার", "fazer"], ["মনোটোন", "monotone"],
  ["মনো", "mono"], ["এক্সব্লেড", "xblade"], ["মবিল", "mobil"], ["মোবিল", "mobil"], ["মবিলের", "mobil"], ["ফি", "filter"],
  ["ফিল্টার", "filter"], ["ফিলটার", "filter"], ["ফিল", "filter"], ["ইঞ্জিন", "engine"], ["অয়েল", "oil"], ["ওয়েল", "oil"],
  ["তেল", "oil"], ["ব্রেক", "brake"], ["ব্রেকের", "brake"], ["প্যাড", "pad"], ["পেড", "pad"], ["প্যাডেল", "padel"],
  ["শু", "shoe"], ["ক্লাচ", "clutch"], ["ক্লাস", "clutch"], ["প্লেট", "plate"], ["চেইন", "chain"], ["চেন", "chain"],
  ["স্প্রকেট", "sprocket"], ["স্পকেট", "spocket"], ["স্প্রোকেট", "sprocket"], ["কিট", "kit"], ["কিটস", "kits"], ["হেলমেট", "helmet"],
  ["বল", "ball"], ["রেসার", "racer"], ["রেচার", "racer"], ["বেয়ারিং", "bearing"], ["বিয়ারিং", "bearing"], ["বেরিং", "bearing"],
  ["লিভার", "lever"], ["লেভার", "lever"], ["লক", "lock"], ["প্লাগ", "plug"], ["ক্যাপ", "cap"], ["বাল্ব", "bulb"],
  ["লাইট", "light"], ["হেডলাইট", "headlight"], ["সিগন্যাল", "signal"], ["সিগনাল", "signal"], ["গ্রিপ", "grip"], ["কভার", "cover"],
  ["মিরর", "mirror"], ["আয়না", "mirror"], ["সুইচ", "switch"], ["সুইস", "switch"], ["ব্যাটারি", "battery"], ["ব্যাটারী", "battery"],
  ["টায়ার", "tyre"], ["টিউব", "tube"], ["সিট", "seat"], ["হর্ন", "horn"], ["কয়েল", "coil"], ["সিডিআই", "cdi"],
  ["রিলে", "relay"], ["রেগুলেটর", "regulator"], ["স্টার্টার", "starter"], ["সেলফ", "self"], ["মোটর", "motor"], ["গ্যাসকেট", "gasket"],
  ["সিল", "seal"], ["পিস্টন", "piston"], ["রিং", "ring"], ["ডিস্ক", "disc"], ["ডিক্স", "disc"], ["ড্রাম", "drum"],
  ["ক্যাবল", "cable"], ["কেবল", "cable"], ["তার", "tar"], ["এক্সেলেটর", "accelerator"], ["এক্সিলেটর", "accelerator"], ["ফর্ক", "fork"],
  ["শক", "shock"], ["শকার", "shocker"], ["সকার", "shocker"], ["এয়ার", "air"], ["কার্বুরেটর", "carburetor"], ["পাম্প", "pump"],
  ["চাবি", "key"], ["নাট", "nut"], ["বোল্ট", "bolt"], ["ওয়াশার", "washer"], ["হ্যান্ডেল", "handle"], ["হ্যান্ডেলবার", "handlebar"],
  ["ইন্ডিকেটর", "indicator"], ["গার্ড", "guard"], ["মাডগার্ড", "mudguard"], ["স্টিকার", "sticker"], ["লুব", "lube"], ["লুব্রিকেন্ট", "lube"],
  ["ক্লিনার", "cleaner"], ["ব্রাশ", "brush"], ["ব্রুশ", "brush"], ["পলিশ", "polish"], ["গ্লাস", "glass"], ["ভাইজার", "visor"],
  ["ভিজর", "visor"], ["রাবার", "rubber"], ["স্প্রিং", "spring"], ["রড", "rod"], ["সেট", "set"], ["ফুল", "full"],
  ["হাফ", "half"], ["ফ্রন্ট", "front"], ["সামনের", "front"], ["রিয়ার", "rear"], ["পিছনের", "rear"], ["বড়", "boro"],
  ["ছোট", "chuto"], ["প্যাঁচ", "pech"], ["প্যাচ", "pech"], ["ক্লাম", "clamp"], ["ক্ল্যাম্প", "clamp"], ["হাউজিং", "housing"],
  ["স্পিডোমিটার", "speedometer"], ["মিটার", "meter"], ["সাইলেন্সার", "silencer"], ["চাকা", "wheel"], ["রিম", "rim"], ["স্পোক", "spoke"],
  ["টুল", "tool"], ["টাংকি", "tanki"], ["ট্যাংকি", "tanki"], ["ট্যাংক", "tank"], ["চেসিস", "chessis"], ["চেচিস", "chessis"], ["সেন্সর", "sensor"], ["ক্যাম", "cam"], ["ভালভ", "valve"], ["সিলিন্ডার", "cylinder"], ["হেড", "head"], ["কালার", "color"],
  ["পেইন্ট", "paint"],
];
const DICT: Record<string, string> = Object.fromEntries(DICT_ENTRIES.map(([k, v]) => [k.normalize("NFC"), v]));

// "B2/B3" মানে "V2/V3" (বাংলায় ব আর ভ এক রকম শোনায়)
const VERSION = /^[bv](\d)$/;

// একসাথে চলে এমন মডেলের নাম (একই যন্ত্রাংশ)। দোকান নিজেও লাইন যোগ করতে পারে।
export const DEFAULT_MODEL_GROUPS = ["MT, MT15, R15, R15M, R15 V3, R15 V4", "FZ, FZS, FZX, FZ-S", "Gixxer, Gixer, Gixxer SF", "RTR, Apache", "Discover, Dis"];

const LETTERS: Record<string, string> = {
  "অ": "o", "আ": "a", "ই": "i", "ঈ": "i", "উ": "u", "ঊ": "u", "ঋ": "ri", "এ": "e", "ঐ": "oi", "ও": "o", "ঔ": "ou",
  "া": "a", "ি": "i", "ী": "i", "ু": "u", "ূ": "u", "ৃ": "ri", "ে": "e", "ৈ": "oi", "ো": "o", "ৌ": "ou", "ং": "ng", "ঃ": "", "ঁ": "", "্": "", "়": "",
  "ক": "k", "খ": "kh", "গ": "g", "ঘ": "gh", "ঙ": "ng", "চ": "ch", "ছ": "ch", "জ": "j", "ঝ": "jh", "ঞ": "n", "ট": "t", "ঠ": "th", "ড": "d", "ঢ": "dh", "ণ": "n",
  "ত": "t", "থ": "th", "দ": "d", "ধ": "dh", "ন": "n", "প": "p", "ফ": "f", "ব": "b", "ভ": "bh", "ম": "m", "য": "j", "র": "r", "ল": "l", "শ": "sh", "ষ": "sh", "স": "s",
  "হ": "h", "ড়": "r", "ঢ়": "rh", "য়": "y", "ৎ": "t",
};
const CONS = new Set(Object.keys(LETTERS).filter((c) => /[ক-হড়ঢ়য়ৎ]/.test(c)));
const DIGITS = "০১২৩৪৫৬৭৮৯";

// একটা বাংলা শব্দ ইংরেজি অক্ষরে (উচ্চারণ ধরে)
export function transliterate(word: string): string {
  let out = "";
  const ch = [...word.normalize("NFC")];
  for (let i = 0; i < ch.length; i++) {
    const c = ch[i];
    const d = DIGITS.indexOf(c);
    if (d >= 0) {
      out += String(d);
      continue;
    }
    if (c === "য" && ch[i - 1] === "্") continue; // য-ফলা (প্যাড)
    const m = LETTERS[c];
    if (m === undefined) {
      out += /[a-z0-9]/i.test(c) ? c.toLowerCase() : "";
      continue;
    }
    out += m;
    // ব্যঞ্জনের পরে কার বা হসন্ত না থাকলে "অ" ধরে নিই (শব্দের শেষে নয়)
    if (CONS.has(c) && i < ch.length - 1) {
      const n = ch[i + 1];
      if (!(n in LETTERS) || CONS.has(n)) out += "o";
    }
  }
  return out;
}

function stripMark(w: string) {
  return w.replace(/[:.।'"’‘]+$/g, "").replace(/^[:.'"]+/, "");
}

// পুরো লেখাকে ইংরেজি শব্দে: চেনা শব্দ অভিধান থেকে, বাকিটা উচ্চারণে।
// উচ্চারণে বানানো শব্দের আগে "~" থাকে, সেগুলো ঢিলেঢালা মেলে।
export function toLatinWords(s: string): string[] {
  const out: string[] = [];
  const parts = s
    .normalize("NFC")
    .replace(/([\u0980-\u09e5])([০-৯0-9])/g, "$1 $2")
    .replace(/[,/()+&]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  for (const raw of parts) {
    const w = stripMark(raw);
    if (!w) continue;
    if (!hasBangla(w)) {
      out.push(...splitLatin(w));
      continue;
    }
    if (w === "ঐ" || w === "ঔ" || w === "〃") continue; // একই, AI না বদলালে বাদ
    if (/^[০-৯]+$/.test(w)) {
      out.push(transliterate(w));
      continue;
    }
    const hit = DICT[w] ?? DICT[w.replace(/(টা|টি|খানা|গুলা|গুলো|ের|র)$/, "")];
    if (hit) out.push(...hit.split(" "));
    else {
      // "২টা" এর মতো সংখ্যা বাদ, বাকিটা উচ্চারণে
      if (/^[০-৯0-9]+(টা|টি|পিস|পিচ)$/.test(w)) continue;
      const t = transliterate(w);
      if (t) out.push("~" + t);
    }
  }
  // "আর ১৫" → "r15" ও
  for (let i = 0; i + 1 < out.length; i++) {
    if (/^[a-z]{1,2}$/.test(out[i]) && /^\d+$/.test(out[i + 1])) out.push(out[i] + out[i + 1]);
  }
  return out;
}

function splitLatin(w: string): string[] {
  return w
    .toLowerCase()
    .replace(/[^a-z0-9\u0980-\u09ff]+/g, " ")
    .split(" ")
    .filter(Boolean);
}

// উচ্চারণের মূল কাঠামো: কাছাকাছি শোনানো অক্ষর এক, স্বরবর্ণ বাদ
export function soundKey(w: string): string {
  let s = w.toLowerCase();
  s = s.replace(/ph/g, "f").replace(/ck/g, "k").replace(/tch/g, "C").replace(/ch/g, "C").replace(/sh/g, "s").replace(/th/g, "t").replace(/dh/g, "d");
  s = s.replace(/kh/g, "k").replace(/gh/g, "g").replace(/bh/g, "b").replace(/jh/g, "j").replace(/rh/g, "r").replace(/x/g, "ks").replace(/q/g, "k");
  s = s.replace(/c/g, "k").replace(/C/g, "c").replace(/z/g, "j").replace(/v/g, "b").replace(/w/g, "");
  const first = s[0] ?? "";
  s = s.replace(/[aeiouyh]/g, "").replace(/(.)\1+/g, "$1");
  return s || first;
}

function lev(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

// মডেল কোডের মতো শব্দ (fz, mt, v3, 150, ahk): এগুলো প্রায় হুবহু মিলতে হবে
const isStrict = (w: string) => /\d/.test(w) || w.length <= 3;
const WEAK = new Set(["set", "full", "half", "kit", "kits", "assy", "all", "new", "the", "and", "for", "pcs", "pc", "no"]);

export type ModelGroups = Map<string, number>;

function canonModel(w: string) {
  const v = w.match(VERSION);
  return v ? `v${v[1]}` : w.replace(/[\s\-]+/g, "");
}

export function buildModelGroups(lines: string[]): ModelGroups {
  const m: ModelGroups = new Map();
  lines.forEach((line, gi) => {
    for (const name of line.split(/[,،|;]+/)) {
      const k = canonModel(name.trim().toLowerCase());
      if (k && !m.has(k)) m.set(k, gi);
    }
  });
  return m;
}

// একই জিনিসের ভিন্ন নাম (দোকানে "mobil filter" = oil filter)
const SAME = new Map<string, number>();
[["oil", "mobil"], ["tyre", "tire"], ["padel", "pedal"], ["sprocket", "spocket"], ["bush", "bosh", "bose"], ["brake", "break"], ["handle", "handel"]].forEach((g, i) =>
  g.forEach((w) => SAME.set(w, i)),
);

// সার্চের একটা শব্দ প্রোডাক্টের কোনো শব্দের কাছাকাছি কিনা (বানান ভুল, উচ্চারণে লেখা "brek" = brake), ০ থেকে ১
const NO_GROUPS: ModelGroups = new Map();
export function fuzzyWordHit(q: string, pWords: string[]): number {
  let best = 0;
  const bare = q.replace(/^~/, "");
  // পাশাপাশি দুটো অক্ষর উল্টে লেখা ("apd" = pad, "barke" = brake)
  const swaps: string[] = [];
  for (let i = 0; i + 1 < bare.length; i++) if (bare[i] !== bare[i + 1]) swaps.push(bare.slice(0, i) + bare[i + 1] + bare[i] + bare.slice(i + 2));
  for (const pw of pWords) {
    if (swaps.includes(pw)) return 0.9;
    if (bare.length >= 3 && swaps.some((x) => pw.startsWith(x))) best = Math.max(best, 0.8);
    // তিন অক্ষরের ছোট শব্দে শুধু উল্টে লেখা ধরা হয়, অন্য ভুল নয়
    if (bare.length <= 3) continue;
    let v = tokenSim(q, pw, NO_GROUPS);
    // খোঁজা শব্দের শুধু শুরুটা মিললে ("headlite" আর "head") পুরো শব্দ মেলার চেয়ে কম
    if (v > 0 && pw.length < bare.length && bare.startsWith(pw)) v = Math.min(v, 0.55 + (0.15 * pw.length) / bare.length);
    if (v > best) best = v;
    if (best === 1) break;
  }
  return best;
}

function tokenSim(q: string, p: string, groups: ModelGroups): number {
  const loose = q.startsWith("~") || p.startsWith("~");
  q = canonModel(q.replace(/^~/, ""));
  p = canonModel(p.replace(/^~/, ""));
  p = canonModel(p);
  if (q === p) return 1;
  if (SAME.has(q) && SAME.get(q) === SAME.get(p)) return 0.95;
  const gq = groups.get(q);
  if (gq !== undefined && gq === groups.get(p)) return 0.92;
  if (isStrict(q) || isStrict(p)) {
    // "fz" খুঁজলে "fzv3" বা "fz150" এর শুরুও চলে
    if (q.length >= 2 && p.startsWith(q) && (/\d|^v/.test(p.slice(q.length)) || (/\d/.test(q) && p.length - q.length <= 1))) return 0.85;
    return 0;
  }
  if (q.length >= 4 && (p.startsWith(q) || q.startsWith(p)) && Math.min(q.length, p.length) >= 4) return 0.9;
  const r1 = 1 - lev(q, p) / Math.max(q.length, p.length);
  // ইংরেজি বা অভিধানের শব্দ: বানান প্রায় মিলতে হবে (spocket/sprocket চলে, ball/all নয়)
  if (!loose) return r1 >= 0.8 ? r1 : 0;
  // উচ্চারণে বানানো শব্দ: শোনায় কাছাকাছি হলেই
  const kq = soundKey(q);
  const kp = soundKey(p);
  if (kq.length >= 2 && kq === kp && q[0] === p[0]) return 0.88;
  const r2 = kq.length >= 2 && kp.length >= 2 ? 1 - lev(kq, kp) / Math.max(kq.length, kp.length) : 0;
  const r = Math.max(r1, r2 * 0.9);
  return r >= 0.66 ? r : 0;
}

export function productWords(name: string, extra: string[] = []): string[] {
  const all = [name, ...extra].join(" ");
  const ws = splitLatin(all);
  const more: string[] = [];
  // "WD-40D" → wd40d, "R-15" → r15
  for (const raw of all.split(/[\s,/()&]+/)) {
    const c = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (c && /[a-z]/.test(c) && /\d/.test(c)) more.push(c);
  }
  for (const w of ws) {
    // "r15" → r, 15, r15; "40d" → 40, d; "r 15" পাশাপাশি থাকলে r15
    const bits = w.match(/[a-z]+|\d+/g);
    if (bits && bits.length > 1) more.push(...bits);
  }
  for (let i = 0; i + 1 < ws.length; i++) if (/^[a-z]{1,2}$/.test(ws[i]) && /^\d+$/.test(ws[i + 1])) more.push(ws[i] + ws[i + 1]);
  return [...new Set([...ws, ...more].flatMap((w) => (hasBangla(w) ? toLatinWords(w) : [w])))];
}

// লেখাটা প্রোডাক্টের সাথে কতটা মেলে, ০ থেকে ১
export function matchScore(queryWords: string[], pWords: string[], groups: ModelGroups): number {
  if (!queryWords.length || !pWords.length) return 0;
  let got = 0;
  let total = 0;
  const used = new Set<number>();
  for (const q of queryWords) {
    const bare = q.replace(/^~/, "");
    const w = WEAK.has(bare) ? 0.4 : isStrict(bare) ? 1.3 : 1;
    total += w;
    let best = 0;
    let bi = -1;
    pWords.forEach((p, i) => {
      const s = tokenSim(q, p, groups);
      if (s > best) {
        best = s;
        bi = i;
      }
    });
    if (bi >= 0) used.add(bi);
    got += w * best;
  }
  const base = got / total;
  // প্রোডাক্টের বেশি শব্দ মিললে একটু বেশি নম্বর (সাধারণ নামের চেয়ে নির্দিষ্টটা আগে)
  const cover = used.size / pWords.length;
  return Math.min(1, base * 0.92 + cover * 0.08);
}

export type Scored<T> = { item: T; score: number };

export function rankProducts<T>(
  text: string,
  items: T[],
  wordsOf: (t: T) => string[],
  o: { groups?: ModelGroups; limit?: number; min?: number; extraQuery?: string } = {},
): Scored<T>[] {
  const groups = o.groups ?? buildModelGroups(DEFAULT_MODEL_GROUPS);
  const q1 = toLatinWords(text);
  const q2 = o.extraQuery ? toLatinWords(o.extraQuery) : [];
  const queries = [q1, q2].filter((q) => q.length);
  if (!queries.length) return [];
  const out: Scored<T>[] = [];
  for (const it of items) {
    const pw = wordsOf(it);
    let s = 0;
    for (const q of queries) s = Math.max(s, matchScore(q, pw, groups));
    if (s >= (o.min ?? 0.45)) out.push({ item: it, score: s });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, o.limit ?? 8);
}
