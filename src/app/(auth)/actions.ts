"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { createShop } from "@/lib/shop";
import { normalizePhone } from "@/lib/format";
import { BUSINESS_TYPES } from "@/lib/business-types";

export type FormState = { error?: string } | undefined;

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  const password = String(form.get("password") ?? "");
  if (!phone) return { error: "সঠিক মোবাইল নম্বর দিন (০১ দিয়ে শুরু, ১১ অঙ্ক)" };
  const [user] = await db.select().from(schema.users).where(eq(schema.users.phone, phone)).limit(1);
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "মোবাইল নম্বর বা পাসওয়ার্ড মিলছে না" };
  }
  const members = await db
    .select({ shopId: schema.shopMembers.shopId, active: schema.shopMembers.active })
    .from(schema.shopMembers)
    .where(eq(schema.shopMembers.userId, user.id));
  const active = members.find((m) => m.active);
  if (!active) return { error: "এই নম্বরে কোনো চালু দোকান নেই। দোকানের মালিকের সাথে কথা বলুন।" };
  await createSession(user.id, active.shopId);
  redirect("/");
}

export async function signupAction(_: FormState, form: FormData): Promise<FormState> {
  const shopName = String(form.get("shopName") ?? "").trim();
  const ownerName = String(form.get("ownerName") ?? "").trim();
  const type = String(form.get("businessType") ?? "general");
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  const password = String(form.get("password") ?? "");

  if (!shopName) return { error: "দোকানের নাম লিখুন" };
  if (!ownerName) return { error: "আপনার নাম লিখুন" };
  if (!BUSINESS_TYPES.some((b) => b.id === type)) return { error: "ব্যবসার ধরন বেছে নিন" };
  if (!phone) return { error: "সঠিক মোবাইল নম্বর দিন (০১ দিয়ে শুরু, ১১ অঙ্ক)" };
  if (password.length < 6) return { error: "পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে" };

  const [exists] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.phone, phone)).limit(1);
  if (exists) return { error: "এই নম্বরে আগেই অ্যাকাউন্ট আছে, লগইন করুন" };

  const [user] = await db
    .insert(schema.users)
    .values({ name: ownerName, phone, passwordHash: await hashPassword(password) })
    .returning();
  const shop = await createShop({ name: shopName, businessType: type, phone, ownerId: user.id });
  await createSession(user.id, shop.id);
  redirect("/?welcome=1");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
