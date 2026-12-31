import { withLang } from "@/lib/i18n-server";
import { actionCtx } from "@/lib/auth";
import { dropOverlap, matchLines, readNotebookPhoto, type PhotoLine } from "@/server/photo-sales";
import { jobState, startJob } from "@/server/photo-jobs";
import { shopMatcher } from "@/server/product-match";
import { json } from "../_util";

// খাতার ছবি পড়া পেছনে চলে (Hostinger প্রায় ১ মিনিটে অনুরোধ কাটে, AI মাঝে মাঝে তার বেশি সময় নেয়)।
// POST কাজ শুরু করে নম্বর দেয়, GET ?job= দিয়ে ব্রাউজার খোঁজ নেয়। কিছু সেভ হয় না।
const READ_MS = 85_000; // AI-র ছবি পড়া (কয়েকটা মডেল মিলিয়ে)
const PICK_MS = 15_000; // কাছের প্রোডাক্ট থেকে AI-র বাছাই

async function handlePOST(req: Request) {
  return json(async () => {
    const body = (await req.json()) as { image?: string; mime?: string; prev?: unknown; kind?: unknown };
    const kind = body.kind === "purchase" ? "purchase" : "sale";
    const ctx = await actionCtx(kind === "purchase" ? "purchase" : "sell");
    // একই পাতার আগের ছবির শেষ কয়েকটা লাইন (দুবার না আসা আর "〃" খোলার জন্য)
    const prev = (Array.isArray(body.prev) ? body.prev : [])
      .slice(-6)
      .map((l) => ({ text: String((l as { text?: unknown })?.text ?? "").slice(0, 120), amount: Math.max(0, Math.round(Number((l as { amount?: unknown })?.amount) || 0)) }))
      .filter((l) => l.text);
    const image = String(body.image ?? "");
    const mime = String(body.mime ?? "");
    const job = startJob(ctx.shop.id, ctx.user.id, async () => {
      const started = Date.now();
      const matcher = await shopMatcher(ctx.shop.id);
      const r = await readNotebookPhoto(image, mime, matcher.hints(40), prev, READ_MS, kind);
      const readMs = Date.now() - started;
      const lines = await matchLines(ctx.shop.id, dropOverlap(prev, r.lines), true, PICK_MS, matcher);
      console.log("photo-sales", { kind, lines: lines.length, readMs, totalMs: Date.now() - started, kb: Math.round(image.length / 1024) });
      return { date: r.date, lines };
    });
    return { job };
  });
}

async function handleGET(req: Request) {
  return json(async () => {
    const ctx = await actionCtx("sell", { write: false });
    const id = new URL(req.url).searchParams.get("job") ?? "";
    return jobState<{ date: string | null; lines: PhotoLine[] }>(id, ctx.shop.id, ctx.user.id);
  });
}

export const POST = (req: Request) => withLang(() => handlePOST(req));
export const GET = (req: Request) => withLang(() => handleGET(req));
