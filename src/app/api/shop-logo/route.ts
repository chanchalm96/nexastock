import { NextResponse } from "next/server";
import { getCtx } from "@/lib/auth";
import { getLogo } from "@/server/logo";

// রসিদের লোগোই দোকানের ছবি (মেনুতে)। শুধু নিজের দোকানের লোগো আসে।
export async function GET() {
  const ctx = await getCtx();
  if (!ctx) return new NextResponse(null, { status: 401 });
  const data = await getLogo(ctx.shop.id);
  const m = data?.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/);
  if (!m) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  return new NextResponse(Buffer.from(m[2], "base64"), {
    headers: { "Content-Type": m[1], "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
