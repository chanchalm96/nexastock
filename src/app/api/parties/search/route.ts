import { NextResponse } from "next/server";
import { getCtx } from "@/lib/auth";
import { listParties, type PartyType } from "@/server/parties";

export async function GET(req: Request) {
  const ctx = await getCtx();
  if (!ctx) return NextResponse.json({ error: "login" }, { status: 401 });
  const sp = new URL(req.url).searchParams;
  const type = sp.get("type") as PartyType | null;
  const { rows } = await listParties(ctx.shop.id, { q: sp.get("q") ?? "", type: type ?? undefined, limit: 10 });
  return NextResponse.json(
    rows.map((p) => ({ id: p.id, name: p.name, phone: p.phone, balance: p.balance, type: p.type })),
    { headers: { "Cache-Control": "no-store" } },
  );
}
