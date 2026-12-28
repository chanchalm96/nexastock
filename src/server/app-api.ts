import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCtx, verifyPassword, actionCtx, run, type Ctx } from "@/lib/auth";
import type { Action } from "@/lib/permissions";
import { normalizePhone } from "@/lib/format";
import { clearLoginFails, loginBlocked, noteLoginFail } from "@/lib/login-limit";
import { ActionError } from "./errors";
import { t } from "@/lib/i18n";

// Android অ্যাপের জন্য। অ্যাপ ওয়েবের একই সেশন টেবিল ব্যবহার করে: লগইনে টোকেন পায়,
// তারপর প্রতিটা রিকোয়েস্টে "Cookie: nx_session=<টোকেন>" পাঠায়, তাই বাকি সব API আগের মতোই চলে।
// কোনো টেবিল বদলায়নি।

const SESSION_DAYS = 60; // getCtx ব্যবহারে নিজে থেকে বাড়ায়, ওয়েবের মতোই
const DAY = 86400000;
const DUMMY_HASH = "$2b$10$mcWegNNWr7zI8Eo.q2dGv.HG47EmCzxsZsiituEBLiuYcwPaVo8mG";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function appLogin(phoneRaw: string, password: string) {
  const phone = normalizePhone(phoneRaw ?? "");
  if (!phone) throw new ActionError(t("সঠিক মোবাইল নম্বর দিন (০১ দিয়ে শুরু, ১১ অঙ্ক)"));
  if (loginBlocked(phone)) throw new ActionError(t("অনেকবার ভুল পাসওয়ার্ড দেওয়া হয়েছে। ১৫ মিনিট পরে আবার চেষ্টা করুন।"));
  const [user] = await db.select().from(schema.users).where(eq(schema.users.phone, phone)).limit(1);
  const ok = await verifyPassword(password ?? "", user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    noteLoginFail(phone);
    throw new ActionError(t("মোবাইল নম্বর বা পাসওয়ার্ড মিলছে না"));
  }
  clearLoginFails(phone);
  const members = await db
    .select({ shopId: schema.shopMembers.shopId, active: schema.shopMembers.active, suspendedAt: schema.shops.suspendedAt })
    .from(schema.shopMembers)
    .innerJoin(schema.shops, eq(schema.shops.id, schema.shopMembers.shopId))
    .where(eq(schema.shopMembers.userId, user.id));
  const active = members.find((m) => m.active && !m.suspendedAt);
  if (!active) {
    if (members.some((m) => m.active && m.suspendedAt)) throw new ActionError(t("এই দোকানের অ্যাকাউন্ট এখন বন্ধ আছে। NexaStock-এর সাথে যোগাযোগ করুন।"));
    throw new ActionError(t("এই নম্বরে কোনো চালু দোকান নেই। দোকানের মালিকের সাথে কথা বলুন।"));
  }
  const token = randomBytes(32).toString("base64url");
  await db.insert(schema.sessions).values({
    id: sha(token),
    userId: user.id,
    shopId: active.shopId,
    expiresAt: new Date(Date.now() + SESSION_DAYS * DAY),
  });
  return { token };
}

export async function appLogout(ctx: Ctx) {
  await db.delete(schema.sessions).where(and(eq(schema.sessions.id, ctx.sessionId), eq(schema.sessions.userId, ctx.user.id)));
}

const headers = { "Cache-Control": "no-store" };

// লগইন না থাকলে 401 আর code "login", যাতে অ্যাপ বোঝে আবার লগইন লাগবে (নেট না থাকা নয়)
export async function appJson<T>(fn: (ctx: Ctx) => Promise<T>, action?: Action, opts?: { write?: boolean }) {
  const ctx = await getCtx();
  if (!ctx) return NextResponse.json({ ok: false, code: "login", error: t("আবার লগইন করুন") }, { status: 401, headers });
  const r = await run(async () => fn(action ? await actionCtx(action, opts ?? { write: false }) : ctx));
  return NextResponse.json(r, { status: r.ok ? 200 : 400, headers });
}
