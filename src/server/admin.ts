import { t } from "@/lib/i18n";
// সুপার অ্যাডমিনের লগইন: দোকান ছাড়া, ইমেইল + পাসওয়ার্ড।
// Next.js ছাড়াও চলে (কুকি সামলায় src/lib/admin-auth.ts), তাই টেস্ট করা যায়।
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { and, eq, isNull, lt } from "drizzle-orm";
import { db, schema } from "@/db";
import { ActionError } from "./errors";

export const ADMIN_SESSION_DAYS = 30;
const DAY = 86400000;
const MIN_PASSWORD = 10;
// ইমেইল না থাকলেও একই সময় লাগুক
const DUMMY_HASH = "$2b$10$mcWegNNWr7zI8Eo.q2dGv.HG47EmCzxsZsiituEBLiuYcwPaVo8mG";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export function normalizeEmail(raw: string) {
  const e = raw.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
}

// নতুন অ্যাডমিন বসানো বা পাসওয়ার্ড ভুলে গেলে আবার চালু করা: পুরোনো পাসওয়ার্ড আর সেশন মুছে
// নির্দিষ্ট সময়ের জন্য /admin/setup খুলে দেয়। শুধু ডাটাবেস/স্ক্রিপ্ট থেকে চলে, ওয়েব থেকে নয়।
export async function armAdmin(rawEmail: string, hours = 24) {
  const email = normalizeEmail(rawEmail);
  if (!email) throw new ActionError(t("সঠিক ইমেইল দিন"));
  const setupUntil = new Date(Date.now() + hours * 3600000);
  const [a] = await db
    .insert(schema.superAdmins)
    .values({ email, setupUntil })
    .onConflictDoUpdate({ target: schema.superAdmins.email, set: { passwordHash: null, setupUntil } })
    .returning();
  await db.delete(schema.adminSessions).where(eq(schema.adminSessions.adminId, a.id));
  return a;
}

// প্রথমবার পাসওয়ার্ড দেওয়া: সারি থাকতে হবে, পাসওয়ার্ড খালি আর setup_until পার হয়নি
export async function setupAdminPassword(rawEmail: string, password: string, again: string) {
  const email = normalizeEmail(rawEmail);
  if (!email) throw new ActionError(t("সঠিক ইমেইল দিন"));
  if (password.length < MIN_PASSWORD) throw new ActionError(t("পাসওয়ার্ড অন্তত {0} অক্ষরের হতে হবে", MIN_PASSWORD));
  if (password !== again) throw new ActionError(t("দুইবার একই পাসওয়ার্ড দিন"));
  const hash = await bcrypt.hash(password, 10);
  const [a] = await db.select().from(schema.superAdmins).where(eq(schema.superAdmins.email, email)).limit(1);
  if (!a || a.passwordHash || !a.setupUntil || a.setupUntil < new Date()) {
    throw new ActionError(t("এই ইমেইলে পাসওয়ার্ড দেওয়ার সুযোগ চালু নেই"));
  }
  // একসাথে দুইবার এলেও একবারই বসবে
  const done = await db
    .update(schema.superAdmins)
    .set({ passwordHash: hash, setupUntil: null })
    .where(and(eq(schema.superAdmins.id, a.id), isNull(schema.superAdmins.passwordHash)))
    .returning({ id: schema.superAdmins.id });
  if (!done[0]) throw new ActionError(t("এই ইমেইলে পাসওয়ার্ড দেওয়ার সুযোগ চালু নেই"));
  return a.id;
}

export async function checkAdminLogin(rawEmail: string, password: string) {
  const email = normalizeEmail(rawEmail);
  const [a] = email ? await db.select().from(schema.superAdmins).where(eq(schema.superAdmins.email, email)).limit(1) : [];
  const ok = await bcrypt.compare(password, a?.passwordHash ?? DUMMY_HASH);
  return a?.passwordHash && ok ? a : null;
}

export async function newAdminSession(adminId: string) {
  const token = randomBytes(32).toString("base64url");
  await db.delete(schema.adminSessions).where(lt(schema.adminSessions.expiresAt, new Date()));
  await db.insert(schema.adminSessions).values({ id: sha(token), adminId, expiresAt: new Date(Date.now() + ADMIN_SESSION_DAYS * DAY) });
  return token;
}

export async function adminFromToken(token: string) {
  const [row] = await db
    .select({ s: schema.adminSessions, a: schema.superAdmins })
    .from(schema.adminSessions)
    .innerJoin(schema.superAdmins, eq(schema.superAdmins.id, schema.adminSessions.adminId))
    .where(eq(schema.adminSessions.id, sha(token)))
    .limit(1);
  if (!row || row.s.expiresAt < new Date() || !row.a.passwordHash) return null;
  return { id: row.a.id, email: row.a.email };
}

export async function endAdminSession(token: string) {
  await db.delete(schema.adminSessions).where(eq(schema.adminSessions.id, sha(token)));
}
