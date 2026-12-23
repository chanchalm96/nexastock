import { t as tr } from "@/lib/i18n";
import { isDate } from "./ledger";
import { ActionError } from "./errors";
import { quickProductSearch } from "./sales";
import { todayDhaka } from "@/lib/format";

// খাতার ছবি থেকে বিক্রির লাইন: Gemini ছবি পড়ে, আমরা দোকানের প্রোডাক্টের সাথে মেলাই।
// কিছুই সেভ হয় না; মালিক দেখে ঠিক করার পর বিক্রির পাতায় নিয়ে সেভ করে।

export type ReadLine = { text: string; en: string; qty: number; amount: number };
export type Candidate = { id: string; name: string; code: string | null; unit: string; salePrice: number; wholesalePrice: number | null; stock: number; isService: boolean };
export type PhotoLine = ReadLine & { candidates: Candidate[] };

export function photoAiReady() {
  return !!process.env.GEMINI_API_KEY;
}

const PROMPT = `This is a photo of a page from a shop's handwritten daily sales notebook in Bangladesh.
The writing is Bangla mixed with English (brand names, bike model short forms like FZ, MT, R15, Pulsar, etc).
Each line is one item sold, with its total price (taka) at the right. Read every sold-item line, top to bottom.

Rules:
- A ditto mark ("ঐ", "〃", "''", "ঐ", or a small hook/“u” like mark) means "same word as the line above in that place". Write the full expanded words, not the mark.
- qty: if the line says a count (e.g. "২টা", "2 pcs", "x2"), use it; otherwise 1.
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
      const qty = toNumber(x.qty);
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
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new ActionError(tr("ছবি পড়ার AI এখনো চালু হয়নি"));
  if (!/^image\/(jpeg|png|webp)$/.test(mime)) throw new ActionError(tr("শুধু ছবি (JPG/PNG) দেওয়া যায়"));
  if (!image || image.length > 7_000_000) throw new ActionError(tr("ছবিটা অনেক বড়, আবার তুলে দিন"));
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash";
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 60_000);
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ inline_data: { mime_type: mime, data: image } }, { text: PROMPT }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0 },
      }),
      signal: ctrl.signal,
    });
  } catch {
    throw new ActionError(tr("AI-এর সাথে যোগাযোগ হয়নি, একটু পরে আবার চেষ্টা করুন"));
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 429) throw new ActionError(tr("আজকের ফ্রি সীমা শেষ বা অনেক দ্রুত চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।"));
  if (!res.ok) {
    console.error("gemini", res.status, (await res.text().catch(() => "")).slice(0, 500));
    throw new ActionError(tr("AI ছবিটা পড়তে পারেনি, একটু পরে আবার চেষ্টা করুন"));
  }
  const data = (await res.json().catch(() => null)) as { candidates?: { content?: { parts?: { text?: string }[] } }[] } | null;
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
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

// প্রতিটা লাইনের জন্য সম্ভাব্য প্রোডাক্ট: আগে পুরো লেখা, না পেলে শব্দ কমিয়ে কমিয়ে (বাংলা আর ইংরেজি দুটোই)
export async function matchLines(shopId: string, lines: ReadLine[]): Promise<PhotoLine[]> {
  const out: PhotoLine[] = [];
  for (const l of lines) {
    const seen = new Map<string, Candidate>();
    const tries: string[] = [];
    for (const s of [l.text, l.en]) {
      const words = s.split(/\s+/).filter((w) => w.length > 1);
      for (let n = words.length; n >= 1 && tries.length < 8; n--) tries.push(words.slice(0, n).join(" "));
      if (words.length > 1) tries.push(words.slice(1).join(" "));
    }
    for (const q of [...new Set(tries)]) {
      if (seen.size >= 3) break;
      const rows = await quickProductSearch(shopId, q, 3);
      for (const r of rows) {
        if (seen.size >= 3) break;
        if (!seen.has(r.id))
          seen.set(r.id, { id: r.id, name: r.name, code: r.code, unit: r.unit, salePrice: r.salePrice, wholesalePrice: r.wholesalePrice, stock: r.stock, isService: r.isService });
      }
    }
    out.push({ ...l, candidates: [...seen.values()] });
  }
  return out;
}
