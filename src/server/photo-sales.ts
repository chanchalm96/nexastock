import { t as tr } from "@/lib/i18n";
import { isDate } from "./ledger";
import { ActionError } from "./errors";
import { shopMatcher } from "./product-match";
import { todayDhaka } from "@/lib/format";

// খাতার ছবি থেকে বিক্রির লাইন: Gemini ছবি পড়ে, আমরা দোকানের প্রোডাক্টের সাথে মেলাই।
// কিছুই সেভ হয় না; মালিক দেখে ঠিক করার পর বিক্রির পাতায় নিয়ে সেভ করে।

export type ReadLine = { text: string; en: string; qty: number; amount: number };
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
- A ditto mark ("ঐ", "〃", "''", "ঐ", or a small hook/“u” like mark) means "same word as the line above in that place". Write the full expanded words, not the mark.
- qty: if the line has a count written (e.g. "2টা", "২টা", "2 pcs", "২ পিস", "x2", "2 জোড়া"), use that number; if no count is written, qty is 1.
  Do not take model numbers (FZ V3, R15, 150, 6202) as a count.
- amount: the number at the right of the line, in taka, as a plain number (convert Bangla digits). It is the line total, not the unit price.
- text: the item exactly as written (expanded), in its original script.
- en: the same item written in English letters (transliterate Bangla words, keep model names), for searching a product list.
- date: the date written at the top of the page as YYYY-MM-DD if readable (day/month/year order, 2-digit years are 20xx), else "".
- Skip totals, crossed-out lines and anything that is not a sold item.
Return only JSON: {"date": "...", "lines": [{"text": "...", "en": "...", "qty": 1, "amount": 250}]}`;

function toNumber(v: unknown): number {
  const s = String(v ?? "").replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[^\d.]/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

export function cleanRead(raw: unknown): { date: string | null; lines: ReadLine[] } {
  const o = (raw && typeof raw === "object" ? raw : {}) as { date?: unknown; lines?: unknown };
  const date = typeof o.date === "string" && isDate(o.date) && o.date <= todayDhaka() ? o.date : null;
  const lines = (Array.isArray(o.lines) ? o.lines : [])
    .slice(0, 80)
    .map((l) => {
      const x = (l && typeof l === "object" ? l : {}) as Record<string, unknown>;
      let qty = toNumber(x.qty);
      // AI গোনা না দিলেও লেখায় "২টা"/"2 pcs" থাকলে সেটাই পরিমাণ
      const written = String(x.text ?? "").match(/(?:^|\s)([0-9০-৯]{1,3})\s*(?:টা|টি|পিস|পিচ|জোড়া|pcs|pc|psc)(?=\s|$)/i);
      if ((!qty || qty === 1) && written) qty = toNumber(written[1]);
      return {
        text: String(x.text ?? "").trim().slice(0, 120),
        en: String(x.en ?? "").trim().slice(0, 120),
        qty: qty > 0 && qty < 10000 ? qty : 1,
        amount: Math.round(toNumber(x.amount) * 100), // পয়সা
      };
    })
    .filter((l) => l.text || l.en);
  return { date, lines };
}

export async function readNotebookPhoto(image: string, mime: string): Promise<{ date: string | null; lines: ReadLine[] }> {
  if (!process.env.GEMINI_API_KEY) throw new ActionError(tr("ছবি পড়ার AI এখনো চালু হয়নি"));
  if (!/^image\/(jpeg|png|webp)$/.test(mime)) throw new ActionError(tr("শুধু ছবি (JPG/PNG) দেওয়া যায়"));
  if (!image || image.length > 7_000_000) throw new ActionError(tr("ছবিটা অনেক বড়, আবার তুলে দিন"));
  let text: string;
  try {
    text = await gemini([{ inline_data: { mime_type: mime, data: image } }, { text: PROMPT }], 60_000);
  } catch (e) {
    throw new ActionError(geminiMessage(e));
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    throw new ActionError(tr("AI ছবিটা পড়তে পারেনি, আরও পরিষ্কার করে তুলে দিন"));
  }
  const r = cleanRead(parsed);
  if (!r.lines.length) throw new ActionError(tr("ছবিতে কোনো বিক্রির লাইন পাওয়া যায়নি"));
  return r;
}

// প্রতিটা লাইনের জন্য সম্ভাব্য প্রোডাক্ট: বাংলা লেখা ইংরেজিতে বদলে কাছাকাছি নাম, মালিকের আগের মেলানো সবার আগে।
// তারপর AI-কে প্রতিটা লাইনের কাছের তালিকা দেখিয়ে সবচেয়ে ঠিকটা বাছতে বলা (না পারলে নামের মিলই থাকে)।
export async function matchLines(shopId: string, lines: ReadLine[], useAi = true): Promise<PhotoLine[]> {
  const m = await shopMatcher(shopId);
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
  if (useAi && process.env.GEMINI_API_KEY) {
    const ask = out.map((l, i) => ({ i, l })).filter(({ l }) => l.via === "match" && l.candidates.length > 1);
    if (ask.length) {
      const picks = await aiPick(ask.map(({ l }) => ({ text: l.text, en: l.en, options: l.candidates.map((c) => c.name) }))).catch(() => null);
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

async function aiPick(lines: { text: string; en: string; options: string[] }[]): Promise<(number | null)[] | null> {
  const body = lines.map((l, i) => `${i + 1}. "${l.text}" (${l.en})\n${l.options.map((o, j) => `   ${j}: ${o}`).join("\n")}`).join("\n");
  const text = await gemini([{ text: PICK_PROMPT + body }], 30_000);
  const parsed = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, "")) as { picks?: unknown[] };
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
  return [...new Set([process.env.GEMINI_MODEL || "gemini-3.5-flash", "gemini-2.5-flash", "gemini-3.1-flash-lite"])];
}

async function gemini(parts: unknown[], timeoutMs: number): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new GeminiError("key", "no key");
  const started = Date.now();
  let last: GeminiError = new GeminiError("other", "no try");
  const list = models();
  for (let i = 0; i < list.length; i++) {
    const left = timeoutMs - (Date.now() - started);
    if (left < 5000) break;
    if (i > 0) await new Promise((r) => setTimeout(r, 800));
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), left);
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(list[i])}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: "application/json", temperature: 0 } }),
        signal: ctrl.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
        return data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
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
      if (ctrl.signal.aborted) break;
    } finally {
      clearTimeout(timer);
    }
  }
  throw last;
}
