import { withLang } from "@/lib/i18n-server";
import { NextResponse } from "next/server";
import { getCtx } from "@/lib/auth";
import { can, canSeeCost } from "@/lib/permissions";
import { productCatalog } from "@/server/products";

// বিক্রি/কেনার স্ক্রিনে সার্চ নেট ছাড়াই করতে পুরো তালিকা ব্রাউজারে রাখা হয়।
// since দিলে শুধু তারপর বদলানো প্রোডাক্ট আসে, তাই পরে আপডেট খুব ছোট।
async function handleGET(req: Request) {
  const ctx = await getCtx();
  if (!ctx) return NextResponse.json({ error: "login" }, { status: 401 });
  const raw = new URL(req.url).searchParams.get("since");
  const since = raw ? new Date(raw) : undefined;
  const at = new Date();
  const items = await productCatalog(ctx.shop.id, {
    since: since && !Number.isNaN(since.getTime()) ? since : undefined,
    showCost: canSeeCost(ctx.role, ctx.shop.settings),
  });
  return NextResponse.json({ at: at.toISOString(), full: !since, items }, { headers: { "Cache-Control": "no-store" } });
}

export const GET = (req: Request) => withLang(() => handleGET(req));
