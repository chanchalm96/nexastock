import { withLang } from "@/lib/i18n-server";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { can } from "@/lib/permissions";
import { appJson } from "@/server/app-api";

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
