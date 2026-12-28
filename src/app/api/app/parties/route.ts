import { withLang } from "@/lib/i18n-server";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { can } from "@/lib/permissions";
import { appJson } from "@/server/app-api";
import { createParty, type PartyType } from "@/server/parties";

const T = schema.parties;

// সব চালু কাস্টমার (আর অনুমতি থাকলে সাপ্লায়ার), ব্যালান্সসহ। অ্যাপ ফোনে রেখে নেট ছাড়া খোঁজে আর বাকির খাতা দেখায়।
export const GET = () =>
  withLang(() =>
    appJson(async (ctx) => {
      const conds = [eq(T.shopId, ctx.shop.id), eq(T.active, true)];
      if (!can(ctx.role, "purchase")) conds.push(eq(T.type, "customer"));
      const rows = await db
        .select({ id: T.id, type: T.type, name: T.name, phone: T.phone, address: T.address, category: T.category, balance: T.balance, s: T.searchText })
        .from(T)
        .where(and(...conds))
        .orderBy(asc(T.name));
      return { at: new Date().toISOString(), items: rows };
    }),
  );

// নতুন কাস্টমার (নেট থাকলে)। কর্মচারী শুধু কাস্টমার যোগ করে।
async function handlePOST(req: Request) {
  const body = (await req.json()) as { type?: PartyType; name: string; phone?: string | null; address?: string | null; category?: string | null };
  return appJson(
    async (ctx) => {
      const type: PartyType = body.type === "supplier" && can(ctx.role, "purchase") ? "supplier" : "customer";
      const p = await createParty({ shopId: ctx.shop.id, userId: ctx.user.id }, { type, name: body.name, phone: body.phone, address: body.address, category: body.category });
      return { id: p.id, type: p.type, name: p.name, phone: p.phone, address: p.address, category: p.category, balance: p.balance, s: p.searchText };
    },
    "editParties",
    { write: true },
  );
}

export const POST = (req: Request) => withLang(() => handlePOST(req));
