import { withLang } from "@/lib/i18n-server";
import { actionCtx } from "@/lib/auth";
import { matchLines, readNotebookPhoto } from "@/server/photo-sales";
import { json } from "../_util";

// খাতার ছবি পড়ে লাইন আর মেলানো প্রোডাক্ট ফেরত দেয়। কিছু সেভ হয় না।
async function handlePOST(req: Request) {
  return json(async () => {
    const ctx = await actionCtx("sell");
    const body = (await req.json()) as { image?: string; mime?: string };
    const r = await readNotebookPhoto(String(body.image ?? ""), String(body.mime ?? ""));
    return { date: r.date, lines: await matchLines(ctx.shop.id, r.lines) };
  });
}

export const POST = (req: Request) => withLang(() => handlePOST(req));
