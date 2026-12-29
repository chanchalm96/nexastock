import { withLang } from "@/lib/i18n-server";
import { NextResponse } from "next/server";
import { getCtx } from "@/lib/auth";
import { listParties } from "@/server/parties";
import { can } from "@/lib/permissions";

// নেট ছাড়া বিক্রিতে কাস্টমার বাছতে পুরো তালিকা ফোনে রাখা হয় (কর্মচারী শুধু কাস্টমার)
async function handleGET() {
  const ctx = await getCtx();
  if (!ctx) return NextResponse.json({ error: "login" }, { status: 401 });
  const types = can(ctx.role, "purchase") ? (["customer", "supplier"] as const) : (["customer"] as const);
  const out: { id: string; name: string; phone: string | null; balance: number; type: string }[] = [];
  for (const type of types) {
    const { rows } = await listParties(ctx.shop.id, { type, limit: 5000 });
    for (const p of rows) out.push({ id: p.id, name: p.name, phone: p.phone, balance: p.balance, type: p.type });
  }
  return NextResponse.json({ at: new Date().toISOString(), items: out }, { headers: { "Cache-Control": "no-store" } });
}

export const GET = () => withLang(() => handleGET());
