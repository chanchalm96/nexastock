import { withLang } from "@/lib/i18n-server";
import { actionCtx } from "@/lib/auth";
import { dropOverlap, matchLines, readNotebookPhoto } from "@/server/photo-sales";
import { shopMatcher } from "@/server/product-match";
import { json } from "../_util";

// খাতার ছবি পড়ে লাইন আর মেলানো প্রোডাক্ট ফেরত দেয়। কিছু সেভ হয় না।
async function handlePOST(req: Request) {
  return json(async () => {
    const ctx = await actionCtx("sell");
    const started = Date.now();
    const body = (await req.json()) as { image?: string; mime?: string; prev?: unknown };
    // একই পাতার আগের ছবির শেষ কয়েকটা লাইন (দুবার না আসা আর "〃" খোলার জন্য)
    const prev = (Array.isArray(body.prev) ? body.prev : [])
      .slice(-6)
      .map((l) => ({ text: String((l as { text?: unknown })?.text ?? "").slice(0, 120), amount: Math.max(0, Math.round(Number((l as { amount?: unknown })?.amount) || 0)) }))
      .filter((l) => l.text);
    const matcher = await shopMatcher(ctx.shop.id);
    const hints = matcher.hints(40);
    const r = await readNotebookPhoto(String(body.image ?? ""), String(body.mime ?? ""), hints, prev);
    r.lines = dropOverlap(prev, r.lines);
    const readMs = Date.now() - started;
    // পুরো অনুরোধ ৫২ সেকেন্ডের মধ্যে শেষ করতে AI-র বাছাইয়ের সময় যা বাকি থাকে
    const lines = await matchLines(ctx.shop.id, r.lines, true, Math.min(12_000, 52_000 - readMs), matcher);
    console.log("photo-sales", { lines: lines.length, readMs, totalMs: Date.now() - started, kb: Math.round(String(body.image ?? "").length / 1024) });
    return { date: r.date, lines };
  });
}

export const POST = (req: Request) => withLang(() => handlePOST(req));
