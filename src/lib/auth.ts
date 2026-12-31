import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Role } from "@/db/schema";
import { can, type Action } from "./permissions";
import { subscriptionState } from "./plans";
import { ActionError } from "@/server/errors";
import { initLang, withLang } from "./i18n-server";
import { t } from "./i18n";
export { ActionError };

const COOKIE = "nx_session";
// সেশন এক বছর টিকে থাকে, আর ব্যবহারে আবার বাড়ে। নিজে লগআউট না করলে ফোনে খোলাই থাকে।
const SESSION_DAYS = 365;
const DAY = 86400000;

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createSession(userId: string, shopId: string | null) {
  const token = randomBytes(32).toString("base64url");
  await db.insert(schema.sessions).values({
    id: sha(token),
    userId,
    shopId,
    expiresAt: new Date(Date.now() + SESSION_DAYS * DAY),
  });
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    // কুকি অনেকদিন রাখা হয়; আসল মেয়াদ ঠিক হয় ডাটাবেসের সেশন দিয়ে
    maxAge: 400 * 86400,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.id, sha(token)));
  jar.delete(COOKIE);
}

export type Ctx = {
  sessionId: string;
  user: { id: string; name: string; phone: string };
  shop: typeof schema.shops.$inferSelect;
  role: Role;
  isSuperAdmin: boolean;
};

export function isSuperAdminPhone(phone: string) {
  return (process.env.SUPER_ADMIN_PHONES ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .includes(phone);
}

// একই রিকোয়েস্টে বারবার ডাটাবেসে না যাওয়ার জন্য cache
export const getCtx = cache(async (): Promise<Ctx | null> => {
  await initLang();
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const id = sha(token);
  // সেশন, ইউজার, দোকান আর সদস্যপদ এক কোয়েরিতে (প্রতিটা পাতায় ডাটাবেসে একবারই যাওয়া)
  const rows = await db
    .select({
      s: schema.sessions,
      u: schema.users,
      shop: schema.shops,
      role: schema.shopMembers.role,
      active: schema.shopMembers.active,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .leftJoin(
      schema.shopMembers,
      and(eq(schema.shopMembers.shopId, schema.sessions.shopId), eq(schema.shopMembers.userId, schema.sessions.userId)),
    )
    .leftJoin(schema.shops, eq(schema.shops.id, schema.shopMembers.shopId))
    .where(eq(schema.sessions.id, id))
    .limit(1);
  const row = rows[0];
  if (!row || row.s.expiresAt < new Date() || !row.s.shopId) return null;
  if (!row.shop || !row.role || !row.active || row.shop.suspendedAt) return null;
  const m = [{ shop: row.shop, role: row.role }];

  // মেয়াদ অর্ধেকের কম বাকি থাকলে আবার বাড়িয়ে দাও
  if (row.s.expiresAt.getTime() - Date.now() < (SESSION_DAYS / 2) * DAY) {
    await db
      .update(schema.sessions)
      .set({ expiresAt: new Date(Date.now() + SESSION_DAYS * DAY) })
      .where(eq(schema.sessions.id, id));
  }

  return {
    sessionId: id,
    user: { id: row.u.id, name: row.u.name, phone: row.u.phone },
    shop: m[0].shop,
    role: m[0].role,
    isSuperAdmin: isSuperAdminPhone(row.u.phone),
  };
});

export async function requireCtx(action?: Action): Promise<Ctx> {
  const ctx = await getCtx();
  if (!ctx) redirect("/login");
  if (action && !can(ctx.role, action)) redirect("/?denied=1");
  return ctx;
}


// সার্ভার অ্যাকশনের ভেতরে: লগইন, অনুমতি আর সাবস্ক্রিপশন যাচাই
export async function actionCtx(action: Action, opts: { write?: boolean } = { write: true }): Promise<Ctx> {
  const ctx = await getCtx();
  if (!ctx) throw new ActionError("আবার লগইন করুন");
  if (!can(ctx.role, action)) throw new ActionError("এই কাজের অনুমতি আপনার নেই");
  if (opts.write !== false && subscriptionState(ctx.shop).status === "expired") {
    throw new ActionError("সাবস্ক্রিপশনের মেয়াদ শেষ। নতুন এন্ট্রি দিতে পেমেন্ট করুন।");
  }
  return ctx;
}

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

// সব সার্ভার অ্যাকশন এই র‍্যাপার দিয়ে চলে, যাতে ভুল হলে সুন্দর বাংলা বার্তা ফেরত যায়
export async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  return withLang(() => runInner(fn));
}

async function runInner<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (e instanceof ActionError) return { ok: false, error: t(e.message) };
    // redirect() ইত্যাদি Next.js-এর নিজস্ব error আবার ছুড়ে দাও
    if (e && typeof e === "object" && "digest" in e) throw e;
    console.error(e);
    return { ok: false, error: t("কিছু একটা সমস্যা হয়েছে, আবার চেষ্টা করুন") };
  }
}
