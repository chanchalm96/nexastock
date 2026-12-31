import { withLang } from "@/lib/i18n-server";
import { NextResponse } from "next/server";
import { getCtx } from "@/lib/auth";
import { can, canSeeCost } from "@/lib/permissions";
import { listProducts, parseStockSort } from "@/server/products";
import { toListRow } from "@/app/(app)/products/list-row";

// ফোনে প্রোডাক্টের তালিকা নিচে টানলে পরের সারিগুলো (একই সার্চ, ক্যাটাগরি, কম স্টক আর সাজানো)
async function handleGET(req: Request) {
  const ctx = await getCtx();
  if (!ctx) return NextResponse.json({ error: "login" }, { status: 401 });
  if (!can(ctx.role, "viewProducts")) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const sp = new URL(req.url).searchParams;
  const offset = Math.max(0, Math.floor(Number(sp.get("offset")) || 0));
  const limit = Math.min(200, Math.max(1, Math.floor(Number(sp.get("limit")) || 100)));
  const list = await listProducts(ctx.shop.id, {
    q: sp.get("q") || undefined,
    categoryId: sp.get("cat") || undefined,
    low: sp.get("low") === "1",
    onlyInactive: sp.get("off") === "1",
    sort: parseStockSort(sp.get("sort")),
    limit,
    offset,
  });
  const showCost = canSeeCost(ctx.role, ctx.shop.settings);
  return NextResponse.json({ rows: list.rows.map((p) => toListRow(p, showCost)), count: list.count }, { headers: { "Cache-Control": "no-store" } });
}

export const GET = (req: Request) => withLang(() => handleGET(req));
