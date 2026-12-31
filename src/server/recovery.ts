import { t } from "@/lib/i18n";
// পাসওয়ার্ড ভুলে গেলে নিজে ফেরত পাওয়ার কোড। SMS বা ইমেইল লাগে না:
// ইউজার আগে থেকে কোডটা বানিয়ে লিখে রাখে, ভুললে মোবাইল নম্বর + কোড দিয়ে নতুন পাসওয়ার্ড দেয়।
import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { normalizePhone } from "@/lib/format";
import { ActionError } from "./errors";

// দেখতে একরকম অক্ষর (0/O, 1/I/L) বাদ
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function newRecoveryCode(): string {
  const chars = Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]);
  return `${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}-${chars.slice(8).join("")}`;
}

export function cleanCode(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

// বর্তমান পাসওয়ার্ড দিয়ে নতুন কোড বানানো; আগের কোড বাতিল হয়ে যায়। কোড শুধু এই একবার দেখানো হয়।
export async function createRecoveryCode(userId: string, password: string): Promise<string> {
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
  if (!u || !(await bcrypt.compare(password, u.passwordHash))) throw new ActionError(t("পাসওয়ার্ড মিলছে না"));
  const code = newRecoveryCode();
  await db.update(schema.users).set({ recoveryHash: await bcrypt.hash(cleanCode(code), 10) }).where(eq(schema.users.id, userId));
  return code;
}

// মোবাইল নম্বর + কোড মিললে নতুন পাসওয়ার্ড বসে, কোড মুছে যায়, সব ডিভাইস থেকে লগআউট হয়
export async function resetWithRecoveryCode(phoneRaw: string, code: string, newPassword: string) {
  const phone = normalizePhone(phoneRaw);
  if (!phone) throw new ActionError(t("সঠিক মোবাইল নম্বর দিন"));
  if (newPassword.length < 6) throw new ActionError(t("নতুন পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে"));
  const [u] = await db.select().from(schema.users).where(eq(schema.users.phone, phone));
  const ok = !!u?.recoveryHash && (await bcrypt.compare(cleanCode(code), u.recoveryHash));
  if (!u || !ok) throw new ActionError(t("মোবাইল নম্বর বা রিকভারি কোড মিলছে না"));
  await db.transaction(async (tx) => {
    await tx.update(schema.users).set({ passwordHash: await bcrypt.hash(newPassword, 10), recoveryHash: null }).where(eq(schema.users.id, u.id));
    await tx.delete(schema.sessions).where(eq(schema.sessions.userId, u.id));
  });
  return u;
}

export async function hasRecoveryCode(userId: string) {
  const [u] = await db.select({ h: schema.users.recoveryHash }).from(schema.users).where(eq(schema.users.id, userId));
  return !!u?.h;
}
