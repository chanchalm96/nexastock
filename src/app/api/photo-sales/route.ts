import { withLang } from "@/lib/i18n-server";
import { actionCtx } from "@/lib/auth";
import { matchLines, readNotebookPhoto } from "@/server/photo-sales";
import { shopMatcher } from "@/server/product-match";
import { json } from "../_util";

// খাতার ছবি পড়ে লাইন আর মেলানো প্রোডাক্ট ফেরত দেয়। কিছু সেভ হয় না।
async function handlePOST(req: Request) {
  return json(async () => {
    const ctx = await actionCtx("sell");
    const started = Date.now();
    const body = (await req.json()) as { image?: string; mime?: string };
    const matcher = await shopMatcher(ctx.shop.id);
    const hints = matcher.hints(40);
    const r = await readNotebookPhoto(String(body.image ?? ""), String(body.mime ?? ""), hints);
    const readMs = Date.now() - started;
    // পুরো অনুরোধ ৫২ সেকেন্ডের মধ্যে শেষ করতে AI-র বাছাইয়ের সময় যা বাকি থাকে
    const lines = await matchLines(ctx.shop.id, r.lines, true, Math.min(12_000, 52_000 - readMs), matcher);
    console.log("photo-sales", { lines: lines.length, readMs, totalMs: Date.now() - started, kb: Math.round(String(body.image ?? "").length / 1024) });
    return { date: r.date, lines };
  });
}

export const POST = (req: Request) => withLang(() => handlePOST(req));
