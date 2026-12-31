"use server";

import { initLang } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { createShop } from "@/lib/shop";
import { normalizePhone } from "@/lib/format";
import { BUSINESS_TYPES } from "@/lib/business-types";
import { clearLoginFails, loginBlocked, noteLoginFail } from "@/lib/login-limit";
import { resetWithRecoveryCode } from "@/server/recovery";
import { ActionError } from "@/server/errors";

// নম্বর না থাকলেও একই সময় লাগুক, যাতে কোন নম্বরে অ্যাকাউন্ট আছে বোঝা না যায়
const DUMMY_HASH = "$2b$10$mcWegNNWr7zI8Eo.q2dGv.HG47EmCzxsZsiituEBLiuYcwPaVo8mG";

export type FormState = { error?: string } | undefined;

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  await initLang();
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  const password = String(form.get("password") ?? "");
  if (!phone) return { error: t("সঠিক মোবাইল নম্বর দিন (০১ দিয়ে শুরু, ১১ অঙ্ক)") };
  if (loginBlocked(phone)) return { error: t("অনেকবার ভুল পাসওয়ার্ড দেওয়া হয়েছে। ১৫ মিনিট পরে আবার চেষ্টা করুন।") };
  const [user] = await db.select().from(schema.users).where(eq(schema.users.phone, phone)).limit(1);
  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    noteLoginFail(phone);
    return { error: t("মোবাইল নম্বর বা পাসওয়ার্ড মিলছে না") };
  }
  clearLoginFails(phone);
  const members = await db
    .select({ shopId: schema.shopMembers.shopId, active: schema.shopMembers.active, suspendedAt: schema.shops.suspendedAt })
    .from(schema.shopMembers)
    .innerJoin(schema.shops, eq(schema.shops.id, schema.shopMembers.shopId))
    .where(eq(schema.shopMembers.userId, user.id));
  const active = members.find((m) => m.active && !m.suspendedAt);
  if (!active) {
    if (members.some((m) => m.active && m.suspendedAt)) return { error: t("এই দোকানের অ্যাকাউন্ট এখন বন্ধ আছে। NexaStock-এর সাথে যোগাযোগ করুন।") };
    return { error: t("এই নম্বরে কোনো চালু দোকান নেই। দোকানের মালিকের সাথে কথা বলুন।") };
  }
  await createSession(user.id, active.shopId);
  redirect("/");
}

export async function signupAction(_: FormState, form: FormData): Promise<FormState> {
  await initLang();
  const shopName = String(form.get("shopName") ?? "").trim();
  const ownerName = String(form.get("ownerName") ?? "").trim();
  const type = String(form.get("businessType") ?? "general");
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  const password = String(form.get("password") ?? "");

  if (!shopName) return { error: t("দোকানের নাম লিখুন") };
  if (!ownerName) return { error: t("আপনার নাম লিখুন") };
  if (!BUSINESS_TYPES.some((b) => b.id === type)) return { error: t("ব্যবসার ধরন বেছে নিন") };
  if (!phone) return { error: t("সঠিক মোবাইল নম্বর দিন (০১ দিয়ে শুরু, ১১ অঙ্ক)") };
  if (password.length < 6) return { error: t("পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে") };

  const [exists] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.phone, phone)).limit(1);
  if (exists) return { error: t("এই নম্বরে আগেই অ্যাকাউন্ট আছে, লগইন করুন") };

  const [user] = await db
    .insert(schema.users)
    .values({ name: ownerName, phone, passwordHash: await hashPassword(password) })
    .returning();
  let shop;
  try {
    shop = await createShop({ name: shopName, businessType: type, phone, ownerId: user.id });
  } catch (e) {
    // দোকান তৈরি না হলে ইউজারও মুছে দাও, যাতে আবার সাইন আপ করা যায়
    await db.delete(schema.users).where(eq(schema.users.id, user.id));
    console.error(e);
    return { error: t("দোকান তৈরি করা যায়নি, আবার চেষ্টা করুন") };
  }
  await createSession(user.id, shop.id);
  redirect("/?welcome=1");
}

export async function logoutAction() {
  await initLang();
  await destroySession();
  redirect("/login");
}

// পাসওয়ার্ড ভুলে গেলে: মোবাইল নম্বর + রিকভারি কোড দিয়ে নতুন পাসওয়ার্ড
export async function forgotAction(_: FormState, form: FormData): Promise<FormState> {
  await initLang();
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  const code = String(form.get("code") ?? "");
  const password = String(form.get("password") ?? "");
  if (!phone) return { error: t("সঠিক মোবাইল নম্বর দিন (০১ দিয়ে শুরু, ১১ অঙ্ক)") };
  if (password !== String(form.get("again") ?? "")) return { error: t("নতুন পাসওয়ার্ড দুইবার একই হয়নি") };
  const key = `recovery:${phone}`;
  if (loginBlocked(key)) return { error: t("অনেকবার ভুল কোড দেওয়া হয়েছে। ১৫ মিনিট পরে আবার চেষ্টা করুন।") };
  let user;
  try {
    user = await resetWithRecoveryCode(phone, code, password);
  } catch (e) {
    if (e instanceof ActionError) {
      noteLoginFail(key);
      return { error: e.message };
    }
    throw e;
  }
  clearLoginFails(key);
  const [active] = await db
    .select({ shopId: schema.shopMembers.shopId })
    .from(schema.shopMembers)
    .where(and(eq(schema.shopMembers.userId, user.id), eq(schema.shopMembers.active, true)))
    .limit(1);
  if (!active) return { error: t("পাসওয়ার্ড বদলেছে, কিন্তু এই নম্বরে কোনো চালু দোকান নেই।") };
  await createSession(user.id, active.shopId);
  redirect("/account?recovered=1");
}
