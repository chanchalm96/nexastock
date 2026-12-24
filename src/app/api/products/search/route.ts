import { withLang } from "@/lib/i18n-server";
import { NextResponse } from "next/server";
import { getCtx } from "@/lib/auth";
import { can, canSeeCost } from "@/lib/permissions";
import { getFields } from "@/server/products";
import { quickProductSearch } from "@/server/sales";

async function handleGET(req: Request) {
  const ctx = await getCtx();
  if (!ctx) return NextResponse.json({ error: "login" }, { status: 401 });
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const [rows, fields] = await Promise.all([quickProductSearch(ctx.shop.id, q), getFields(ctx.shop.id)]);
  const showCost = canSeeCost(ctx.role, ctx.shop.settings);
  const keys = fields.filter((f) => f.showInList).map((f) => f.key);
  return NextResponse.json(
    rows.map((r) => ({
      id: r.id,
      name: r.name,
      code: r.code,
      unit: r.unit,
      salePrice: r.salePrice,
      wholesalePrice: r.wholesalePrice,
      mrp: r.mrp,
      discount: r.discount,
      discountPct: r.discountPct,
      purchasePrice: showCost ? r.purchasePrice : undefined,
      stock: r.stock,
      isService: r.isService,
      info: keys.map((k) => r.attributes[k]).filter(Boolean).join(" · "),
    })),
    { headers: { "Cache-Control": "no-store" } },
  );
}

export const GET = (req: Request) => withLang(() => handleGET(req));
