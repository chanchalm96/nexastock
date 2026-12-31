import { t as tr } from "@/lib/i18n";
import { isDate } from "./ledger";
import { ActionError } from "./errors";
import { shopMatcher } from "./product-match";
import { todayDhaka } from "@/lib/format";

// খাতার ছবি থেকে বিক্রির লাইন: Gemini ছবি পড়ে, আমরা দোকানের প্রোডাক্টের সাথে মেলাই।
// কিছুই সেভ হয় না; মালিক দেখে ঠিক করার পর বিক্রির পাতায় নিয়ে সেভ করে।

export type ReadLine = { text: string; en: string; qty: number; amount: number; raw?: string }; // raw = খাতায় যেভাবে লেখা (চিহ্নসহ)
export type Candidate = { id: string; name: string; code: string | null; unit: string; salePrice: number; wholesalePrice: number | null; stock: number; isService: boolean; score?: number };
// via: alias = আগে মালিক মিলিয়েছিল, ai = AI কাছের তালিকা থেকে বেছেছে, match = শুধু নাম মিলিয়ে
export type PhotoLine = ReadLine & { candidates: Candidate[]; via: "alias" | "ai" | "match" | "none" };

export function photoAiReady() {
  return !!process.env.GEMINI_API_KEY;
}

const PROMPT = `This is a photo of a page from a shop's handwritten daily sales notebook in Bangladesh.
The writing is Bangla mixed with English (brand names, bike model short forms like FZ, MT, R15, Pulsar, etc).
The shop's product list is in English, so the "en" field matters most. Common shorthand in these notebooks:
"সু:" = Suzuki, "ইয়া:" = Yamaha, "হো:" = Honda, "ফি:" = filter, "মবিল ফি:" = mobil filter (oil filter), "এয়ার ফি:" = air filter,
"B2/B3/B4" after a model = V2/V3/V4 (version), "MT" = MT15, "Pz" or "পাল:" may be Pulsar, "জিক্সার" = Gixxer, "চেসিস বুশ" = chessis bosh.
Write part names in "en" the way shops write them in English: brake pad, brake shoe, clutch plate, clutch lever, ball racer, bearing,
mobil filter, air filter, spark plug, plug cap, chain sprocket kit, drum rubber, horn, helmet, mirror, grip, lock, cable, bulb, seal.
Each line is one item sold, with its total price (taka) at the right. Read every sold-item line, top to bottom.

Rules:
- Ditto marks: the writer often puts a small two-stroke mark instead of repeating a word from the line above. It can look like
  "〃", "''", "ঐ", "ㄴ", "u", "v", "৲", "^" or a little hook. It means "the same word(s) as the line above, at that position".
  Expand it word by word, using the line directly above (which may itself have been expanded, so marks chain down the page).
  A mark at the start repeats the first word above (usually the bike model, e.g. "MT"). A mark at the end, after the words that
  changed, repeats the rest of the words above. Example (one item per line):
    "MT চেইন স্প্রকেট"     -> MT চেইন স্প্রকেট
    "〃 ACC ক্যাবল"        -> MT ACC ক্যাবল
    "〃 ক্লাচ প্লেট"        -> MT ক্লাচ প্লেট
    "〃 ইন্ডু 〃"           -> MT ইন্ডু ক্লাচ প্লেট
    "〃 মাড গার্ড স্ক্রু"   -> MT মাড গার্ড স্ক্রু
  Put the expanded words in "text" and "en", never the mark; put the line exactly as written, with each mark as "〃", in "raw".
- qty: if the line has a count written (e.g. "2টা", "২টা", "2 pcs", "২ পিস", "x2", "2 জোড়া"), use that number; if no count is written, qty is 1.
  Do not take model numbers (FZ V3, R15, 150, 6202) as a count.
- amount: the number at the right of the line, in taka, as a plain number (convert Bangla digits). It is the line total, not the unit price.
- text: the item as written, with ditto marks expanded, in its original script.
- raw: the item exactly as written on the page, ditto marks shown as "〃".
- en: the same item written in English letters (transliterate Bangla words, keep model names), for searching a product list.
- date: the date written at the top of the page as YYYY-MM-DD if readable (day/month/year order, 2-digit years are 20xx), else "".
- A line with a line drawn through it (the words and/or the amount struck out) was cancelled: skip it, and do not use it
  as "the line above" for ditto marks. Also skip totals and anything that is not a sold item.
Return only JSON: {"date": "...", "lines": [{"text": "...", "raw": "...", "en": "...", "qty": 1, "amount": 250}]}`;

// উত্তর যেন সবসময় এই আকারে আসে
const READ_SCHEMA = {
  type: "OBJECT",
  properties: {
    date: { type: "STRING" },
    lines: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { text: { type: "STRING" }, raw: { type: "STRING" }, en: { type: "STRING" }, qty: { type: "NUMBER" }, amount: { type: "NUMBER" } },
        required: ["text", "en", "qty", "amount"],
      },
    },
  },
  required: ["date", "lines"],
};

function toNumber(v: unknown): number {
  const s = String(v ?? "").replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[^\d.]/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

// AI-র উত্তরের আকার একটু এদিক-ওদিক হলেও (তালিকা সরাসরি, অন্য নামের ঘর) লাইন খুঁজে নেওয়া
function findLines(raw: unknown): { date: unknown; lines: unknown[] } {
  if (Array.isArray(raw)) {
    const first = raw[0] as Record<string, unknown> | undefined;
    if (raw.length === 1 && first && typeof first === "object" && !("amount" in first) && findLines(first).lines.length) return findLines(first);
    return { date: null, lines: raw };
  }
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const key = Object.keys(o).find((k) => Array.isArray(o[k]) && /^(lines|items|sales|entries|rows|data|products)$/i.test(k)) ?? Object.keys(o).find((k) => Array.isArray(o[k]));
  return { date: o.date ?? o.Date, lines: key ? (o[key] as unknown[]) : [] };
}

function pick(x: Record<string, unknown>, ...keys: string[]): unknown {
  for (const k of keys) {
    const hit = Object.keys(x).find((y) => y.toLowerCase() === k);
    if (hit && x[hit] !== undefined && x[hit] !== null && x[hit] !== "") return x[hit];
  }
  return undefined;
}

// ``` বা আগে-পরে লেখা থাকলেও JSON অংশটা বের করা
export function parseLoose(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
  try {
    return JSON.parse(t);
  } catch {
    const i = t.search(/[[{]/);
    const j = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
    if (i < 0 || j <= i) throw new Error("no json");
    return JSON.parse(t.slice(i, j + 1));
  }
}

export function cleanRead(raw: unknown): { date: string | null; lines: ReadLine[] } {
  const o = findLines(raw);
  const date = typeof o.date === "string" && isDate(o.date) && o.date <= todayDhaka() ? o.date : null;
  const lines = o.lines
    .slice(0, 80)
    .map((l) => {
      const y = (l && typeof l === "object" ? l : typeof l === "string" ? { text: l } : {}) as Record<string, unknown>;
      const x = {
        text: pick(y, "text", "item", "name", "product", "description", "line"),
        en: pick(y, "en", "english", "name_en", "item_en"),
        qty: pick(y, "qty", "quantity", "count", "pcs"),
        amount: pick(y, "amount", "total", "price", "taka", "value"),
        raw: pick(y, "raw", "written", "original", "as_written"),
      };
      let qty = toNumber(x.qty);
      // AI গোনা না দিলেও লেখায় "২টা"/"2 pcs" থাকলে সেটাই পরিমাণ
      const written = String(x.text ?? "").match(/(?:^|\s)([0-9০-৯]{1,3})\s*(?:টা|টি|পিস|পিচ|জোড়া|pcs|pc|psc)(?=\s|$)/i);
      if ((!qty || qty === 1) && written) qty = toNumber(written[1]);
      return {
        text: String(x.text ?? "").trim().slice(0, 120),
        en: String(x.en ?? "").trim().slice(0, 120),
        qty: qty > 0 && qty < 10000 ? qty : 1,
        amount: Math.round(toNumber(x.amount) * 100), // পয়সা
        ...(x.raw && String(x.raw).trim() && String(x.raw).trim() !== String(x.text ?? "").trim() ? { raw: String(x.raw).trim().slice(0, 120) } : {}),
      };
    })
    .filter((l) => l.text || l.en);
  return { date, lines };
}

export type PrevLine = { text: string; amount: number }; // আগের ছবির শেষ লাইন (টাকা পয়সায়)

// একই পাতার কয়েকটা ছবি: নতুন ছবির শুরুতে আগের ছবির শেষের লাইনগুলো আবার এলে বাদ।
// আগের তালিকার শেষ k লাইন আর নতুন তালিকার প্রথম k লাইন একই হলে (লেখা বা টাকা মিলিয়ে) সবচেয়ে বড় k বাদ দেয়।
export function dropOverlap(prev: PrevLine[], lines: ReadLine[]): ReadLine[] {
  const key = (s: string) => s.toLowerCase().replace(/[\s.:,'"`\-]+/g, "");
  const same = (a: PrevLine, b: ReadLine) => a.amount === b.amount && (key(a.text) === key(b.text) || a.amount > 0);
  for (let k = Math.min(prev.length, lines.length); k > 0; k--) {
    let ok = true;
    for (let i = 0; i < k && ok; i++) ok = same(prev[prev.length - k + i], lines[i]);
    // একটা মাত্র লাইন মিললে লেখাও মিলতে হবে (শুধু টাকা একই হলে অন্য মাল হতে পারে)
    if (ok && k === 1 && key(prev[prev.length - 1].text) !== key(lines[0].text)) ok = false;
    if (ok) return lines.slice(k);
  }
  return lines;
}

// কেনার খাতা বা সাপ্লায়ারের মেমো: একই নিয়ম, শুধু লাইন মানে কেনা মাল আর ডানের টাকা কেনা দামের মোট
function promptFor(kind: "sale" | "purchase") {
  if (kind === "sale") return PROMPT;
  return PROMPT.replace("handwritten daily sales notebook", "handwritten purchase notebook or a supplier's memo/challan (items the shop bought)")
    .replace("Each line is one item sold, with its total price (taka) at the right. Read every sold-item line, top to bottom.", "Each line is one item bought, often with quantity, and its total cost (taka) at the right. If a line shows quantity x rate = amount, use the amount as the line total. Read every item line, top to bottom; skip the grand total and payment lines.");
}

export async function readNotebookPhoto(image: string, mime: string, hints: { text: string; name: string }[] = [], prev: PrevLine[] = [], budgetMs = 42_000, kind: "sale" | "purchase" = "sale"): Promise<{ date: string | null; lines: ReadLine[] }> {
  if (!process.env.GEMINI_API_KEY) throw new ActionError(tr("ছবি পড়ার AI এখনো চালু হয়নি"));
  if (!/^image\/(jpeg|png|webp)$/.test(mime)) throw new ActionError(tr("শুধু ছবি (JPG/PNG) দেওয়া যায়"));
  if (!image || image.length > 7_000_000) throw new ActionError(tr("ছবিটা অনেক বড়, আবার তুলে দিন"));
  let text: string;
  try {
    // পড়া পেছনে চলে (photo-jobs), তাই সময় Hostinger-এর ১ মিনিটে বাঁধা নয়; সীমা budgetMs
    // এই দোকানে আগে মালিক যেভাবে মিলিয়েছে, সেটা AI-কে উদাহরণ হিসেবে
    const learned = hints.length
      ? `\n\nThis shop's own shorthand, learned from the owner's past corrections (handwritten text = product):\n${hints.map((h) => `"${h.text.replace(/"/g, "'")}" = ${h.name.replace(/\n/g, " ")}`).join("\n")}\nWhen a line matches one of these, write that product's name in "en".`
      : "";
    // একই পাতার পরের ছবি: আগের ছবির শেষ লাইনগুলো জানানো, যাতে উপরের "〃" ঠিক খোলে আর একই লাইন দুবার না আসে
    const cont = prev.length
      ? `\n\nThis photo continues the same notebook page from an earlier photo. The last lines already read from the earlier photo were, in order:\n${prev.map((l) => `"${l.text.replace(/"/g, "'")}" ${Math.round(l.amount / 100)}`).join("\n")}\nThe top of this photo may show some of these same lines again: do not return those again; start from the first line after them. For ditto marks on the first new line, "the line above" is the last of these lines.`
      : "";
    text = await gemini([{ inline_data: { mime_type: mime, data: image } }, { text: promptFor(kind) + learned + cont }], budgetMs, READ_SCHEMA);
  } catch (e) {
    throw new ActionError(geminiMessage(e));
  }
  let parsed: unknown;
  try {
    parsed = parseLoose(text);
  } catch {
    throw new ActionError(tr("AI ছবিটা পড়তে পারেনি, আরও পরিষ্কার করে তুলে দিন"));
  }
  const r = cleanRead(parsed);
  // পরের ছবিতে শুধু আগের ছবির লাইনই থাকলে AI কিছু না দেওয়াই ঠিক
  if (!r.lines.length && prev.length) return r;
  if (!r.lines.length) {
    // কেন লাইন পাওয়া গেল না বোঝার জন্য উত্তরের শুরুটা লগে (key বা ছবি নয়)
    console.error("gemini read: no lines", text.replace(/\s+/g, " ").slice(0, 400));
    throw new ActionError(tr("ছবিতে কোনো মালের লাইন পাওয়া যায়নি"));
  }
  return r;
}

// প্রতিটা লাইনের জন্য সম্ভাব্য প্রোডাক্ট: বাংলা লেখা ইংরেজিতে বদলে কাছাকাছি নাম, মালিকের আগের মেলানো সবার আগে।
// তারপর AI-কে প্রতিটা লাইনের কাছের তালিকা দেখিয়ে সবচেয়ে ঠিকটা বাছতে বলা (না পারলে নামের মিলই থাকে)।
export async function matchLines(shopId: string, lines: ReadLine[], useAi = true, aiMs = 12_000, matcher?: Awaited<ReturnType<typeof shopMatcher>>): Promise<PhotoLine[]> {
  const m = matcher ?? (await shopMatcher(shopId));
  const out: PhotoLine[] = lines.map((l) => {
    const r = m.rank(l.text, l.en, 6);
    const candidates = r.map(({ row, score }) => ({
      id: row.id,
      name: row.name,
      code: row.code,
      unit: row.unit as string,
      salePrice: row.salePrice as number,
      wholesalePrice: (row.wholesalePrice as number | null) ?? null,
      stock: row.stock as number,
      isService: row.isService as boolean,
      score: Math.round(score * 100) / 100,
    }));
    return { ...l, candidates, via: r[0]?.via === "alias" ? "alias" : candidates.length ? "match" : "none" };
  });
  if (useAi && aiMs >= 5000 && process.env.GEMINI_API_KEY) {
    const ask = out.map((l, i) => ({ i, l })).filter(({ l }) => l.via === "match" && l.candidates.length > 1);
    if (ask.length) {
      const picks = await aiPick(ask.map(({ l }) => ({ text: l.text, en: l.en, options: l.candidates.map((c) => c.name) })), aiMs).catch(() => null);
      picks?.forEach((pick, k) => {
        const line = out[ask[k].i];
        if (pick === null || pick < 0 || pick >= line.candidates.length) return;
        const [c] = line.candidates.splice(pick, 1);
        line.candidates.unshift(c);
        line.via = "ai";
      });
    }
  }
  return out;
}

const PICK_PROMPT = `A bike/auto parts shop in Bangladesh wrote sales in a notebook in Bangla shorthand. For each line, choose which product
from its numbered options is the item sold. Bike models that share parts: MT15 = R15 = R15M; "B3" = "V3". Brand shorthand: সু = Suzuki, ইয়া = Yamaha.
If none of the options is clearly the same item, answer -1. Do not guess between different parts.
Return only JSON: {"picks": [index or -1 for each line, in order]}.
Lines:
`;

async function aiPick(lines: { text: string; en: string; options: string[] }[], ms: number): Promise<(number | null)[] | null> {
  const body = lines.map((l, i) => `${i + 1}. "${l.text}" (${l.en})\n${l.options.map((o, j) => `   ${j}: ${o}`).join("\n")}`).join("\n");
  const text = await gemini([{ text: PICK_PROMPT + body }], ms);
  const parsed = parseLoose(text) as { picks?: unknown[] };
  if (!Array.isArray(parsed.picks) || parsed.picks.length !== lines.length) return null;
  return parsed.picks.map((p) => (typeof p === "number" && Number.isInteger(p) ? p : null));
}

export class GeminiError extends Error {
  constructor(public kind: "busy" | "limit" | "key" | "bad_image" | "timeout" | "network" | "other", detail: string) {
    super(detail);
  }
}

// Google-এর উত্তর থেকে কারণ বোঝা। 503 = ভিড়, 429 = সীমা শেষ, 400/403 key ঠিক নেই
function classify(status: number, body: string): GeminiError["kind"] {
  if (status === 503 || status === 500 || status === 502 || status === 504) return "busy";
  if (status === 429) return "limit";
  if (status === 401 || status === 403 || /API_KEY_INVALID|API key not valid|PERMISSION_DENIED|SERVICE_DISABLED/i.test(body)) return "key";
  if (status === 400 && /image|inline_data|mime|payload|too large/i.test(body)) return "bad_image";
  return "other";
}

export function geminiMessage(e: unknown): string {
  const kind = e instanceof GeminiError ? e.kind : "other";
  switch (kind) {
    case "busy":
      return tr("Google-এর AI এখন খুব ব্যস্ত। এক-দুই মিনিট পরে আবার চেষ্টা করুন।");
    case "limit":
      return tr("আজকের ফ্রি সীমা শেষ বা অনেক দ্রুত চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।");
    case "key":
      return tr("Gemini-র key ঠিক নেই বা বন্ধ হয়ে গেছে। Hostinger-এ GEMINI_API_KEY আবার দেখুন।");
    case "bad_image":
      return tr("AI ছবিটা নিতে পারেনি। আরেকবার তুলে দিন।");
    case "timeout":
      return tr("AI উত্তর দিতে দেরি করছে। আবার চেষ্টা করুন।");
    case "network":
      return tr("AI-এর সাথে যোগাযোগ হয়নি, একটু পরে আবার চেষ্টা করুন");
    default:
      return tr("AI ছবিটা পড়তে পারেনি, একটু পরে আবার চেষ্টা করুন");
  }
}

// ফ্রি সুবিধার মডেল; একটা ব্যস্ত বা সীমা শেষ হলে পরেরটা
function models(): string[] {
  // gemini-2.5-flash নতুন ব্যবহারকারীদের জন্য বন্ধ (২৩ ডিসেম্বর লগে 404), তাই তার জায়গায় 3.5-flash-lite
  return [...new Set([process.env.GEMINI_MODEL || "gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"])];
}

async function gemini(parts: unknown[], timeoutMs: number, schema?: object): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new GeminiError("key", "no key");
  const started = Date.now();
  let last: GeminiError = new GeminiError("other", "no try");
  const list = models();
  for (let i = 0; i < list.length; i++) {
    const left = timeoutMs - (Date.now() - started);
    if (left < 5000) break;
    // প্রথম মডেল সব সময় খেয়ে ফেললে পরেরটার সুযোগ থাকে না
    const tryMs = i < list.length - 1 ? Math.min(left, Math.max(8000, Math.round(timeoutMs * 0.65))) : left;
    if (i > 0) await new Promise((r) => setTimeout(r, 800));
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), tryMs);
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(list[i])}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: "application/json", temperature: 0, ...(schema ? { responseSchema: schema } : {}) } }),
        signal: ctrl.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as { candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
        const c = data?.candidates?.[0];
        const out = c?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? "").join("") ?? "";
        if (!out.trim()) console.error("gemini empty", list[i], c?.finishReason ?? "no candidate");
        return out;
      }
      const body = (await res.text().catch(() => "")).slice(0, 400);
      const kind = res.status === 404 ? "other" : classify(res.status, body);
      console.error("gemini", list[i], res.status, body.replace(/\s+/g, " ").slice(0, 300));
      // ভিড় বা সীমার খবর হারায় না, পরের মডেল "পাওয়া যায়নি" বললেও
      if (!(kind === "other" && (last.kind === "busy" || last.kind === "limit"))) last = new GeminiError(kind, `${res.status}`);
      // key বা ছবির সমস্যা অন্য মডেলেও একই হবে
      if (kind === "key" || kind === "bad_image") throw last;
    } catch (e) {
      if (e instanceof GeminiError) throw e;
      last = new GeminiError(ctrl.signal.aborted ? "timeout" : "network", String(e));
      console.error("gemini", list[i], ctrl.signal.aborted ? `timeout ${tryMs}ms` : "network");
    } finally {
      clearTimeout(timer);
    }
  }
  throw last;
}
