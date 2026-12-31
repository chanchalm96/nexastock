import { t } from "@/lib/i18n";
import { and, asc, count, desc, eq, ne, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db, schema } from "@/db";
import type { Role } from "@/db/schema";
import { normalizePhone } from "@/lib/format";
import { maxUsersFor, planById } from "@/lib/plans";
import { ActionError } from "./errors";
import type { Actor } from "./types";
import { logActivity } from "./activity";

const M = schema.shopMembers;
const ROLES: Role[] = ["owner", "manager", "staff"];

export async function listMembers(shopId: string) {
  return db
    .select({ userId: schema.users.id, name: schema.users.name, phone: schema.users.phone, role: M.role, active: M.active, createdAt: M.createdAt })
    .from(M)
    .innerJoin(schema.users, eq(schema.users.id, M.userId))
    .where(eq(M.shopId, shopId))
    .orderBy(asc(M.createdAt));
}

async function activeCount(shopId: string) {
  const [r] = await db.select({ n: count() }).from(M).where(and(eq(M.shopId, shopId), eq(M.active, true)));
  return r.n;
}

async function addMemberInner(actor: Actor, input: { name: string; phone: string; password?: string; role: Role }) {
  const phone = normalizePhone(input.phone);
  if (!phone) throw new ActionError(t("সঠিক মোবাইল নম্বর দিন"));
  if (!ROLES.includes(input.role)) throw new ActionError(t("রোল বেছে নিন"));
  const [shop] = await db.select().from(schema.shops).where(eq(schema.shops.id, actor.shopId));
  if ((await activeCount(actor.shopId)) >= maxUsersFor(shop.plan)) {
    throw new ActionError(t("আপনার প্যাকেজে সর্বোচ্চ {0} জন ইউজার রাখা যায়। বড় প্যাকেজ নিন বা কাউকে বন্ধ করুন।", maxUsersFor(shop.plan)));
  }
  return db.transaction(async (tx) => {
    let [user] = await tx.select().from(schema.users).where(eq(schema.users.phone, phone));
    const existing = !!user;
    if (user) {
      const [m] = await tx.select().from(M).where(and(eq(M.shopId, actor.shopId), eq(M.userId, user.id)));
      if (m?.active) throw new ActionError(t("এই নম্বর আগেই এই দোকানে আছে"));
      if (m) {
        await tx.update(M).set({ active: true, role: input.role }).where(and(eq(M.shopId, actor.shopId), eq(M.userId, user.id)));
        return { user, existing: true };
      }
    } else {
      const name = input.name.trim();
      if (!name) throw new ActionError(t("নাম লিখুন"));
      if (!input.password || input.password.length < 6) throw new ActionError(t("পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে"));
      [user] = await tx.insert(schema.users).values({ name, phone, passwordHash: await bcrypt.hash(input.password, 10) }).returning();
    }
    await tx.insert(M).values({ shopId: actor.shopId, userId: user.id, role: input.role });
    // আগে থেকে অ্যাকাউন্ট থাকলে তার নিজের পাসওয়ার্ডই থাকবে
    return { user, existing };
  });
}

async function ownerCount(shopId: string, exceptUserId?: string) {
  const conds = [eq(M.shopId, shopId), eq(M.role, "owner"), eq(M.active, true)];
  if (exceptUserId) conds.push(ne(M.userId, exceptUserId));
  const [r] = await db.select({ n: count() }).from(M).where(and(...conds));
  return r.n;
}

async function updateMemberInner(actor: Actor, userId: string, input: { role?: Role; active?: boolean }) {
  if (userId === actor.userId) throw new ActionError(t("নিজের রোল বা অ্যাকাউন্ট এখান থেকে বদলানো যায় না"));
  const [m] = await db.select().from(M).where(and(eq(M.shopId, actor.shopId), eq(M.userId, userId)));
  if (!m) throw new ActionError(t("ইউজার পাওয়া যায়নি"));
  if (input.role && !ROLES.includes(input.role)) throw new ActionError(t("রোল ঠিক নেই"));
  const losingOwner = m.role === "owner" && ((input.role && input.role !== "owner") || input.active === false);
  if (losingOwner && (await ownerCount(actor.shopId, userId)) === 0) throw new ActionError(t("অন্তত একজন মালিক থাকতে হবে"));
  if (input.active === true && !m.active) {
    const [shop] = await db.select().from(schema.shops).where(eq(schema.shops.id, actor.shopId));
    if ((await activeCount(actor.shopId)) >= maxUsersFor(shop.plan)) throw new ActionError(t("প্যাকেজের ইউজার সীমা পূর্ণ"));
  }
  await db
    .update(M)
    .set({ ...(input.role ? { role: input.role } : {}), ...(input.active !== undefined ? { active: input.active } : {}) })
    .where(and(eq(M.shopId, actor.shopId), eq(M.userId, userId)));
  if (input.active === false) {
    // বন্ধ করা ইউজার সাথে সাথে লগআউট
    await db.delete(schema.sessions).where(and(eq(schema.sessions.userId, userId), eq(schema.sessions.shopId, actor.shopId)));
  }
}

// মালিক কর্মচারীর পাসওয়ার্ড বদলাতে পারে, যদি সে শুধু এই দোকানেরই ইউজার হয়
async function resetMemberPasswordInner(actor: Actor, userId: string, password: string) {
  if (password.length < 6) throw new ActionError(t("পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে"));
  const memberships = await db.select().from(M).where(eq(M.userId, userId));
  if (!memberships.some((m) => m.shopId === actor.shopId)) throw new ActionError(t("ইউজার পাওয়া যায়নি"));
  if (memberships.length > 1) throw new ActionError(t("এই ইউজার অন্য দোকানেও আছেন, তাই তার পাসওয়ার্ড তিনি নিজেই বদলাবেন"));
  await db.update(schema.users).set({ passwordHash: await bcrypt.hash(password, 10) }).where(eq(schema.users.id, userId));
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
}

export async function changeOwnPassword(userId: string, current: string, next: string, keepSessionId: string) {
  if (next.length < 6) throw new ActionError(t("নতুন পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে"));
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
  if (!u || !(await bcrypt.compare(current, u.passwordHash))) throw new ActionError(t("বর্তমান পাসওয়ার্ড মিলছে না"));
  await db.update(schema.users).set({ passwordHash: await bcrypt.hash(next, 10) }).where(eq(schema.users.id, userId));
  // অন্য সব ডিভাইস থেকে লগআউট, এইটা থাকবে
  await db.delete(schema.sessions).where(and(eq(schema.sessions.userId, userId), ne(schema.sessions.id, keepSessionId)));
}

// ---------- সাবস্ক্রিপশন (সুপার অ্যাডমিন পেমেন্ট লেখে) ----------

export async function recordSubscriptionPayment(
  by: { userId: string | null; adminId: string | null },
  input: { shopId: string; plan: string; months: number; amount: number; method?: string; reference?: string },
) {
  const plan = planById(input.plan);
  if (!plan) throw new ActionError(t("প্যাকেজ বেছে নিন"));
  const months = Math.round(input.months);
  if (!(months >= 1 && months <= 36)) throw new ActionError(t("মাস ১ থেকে ৩৬ এর মধ্যে"));
  return db.transaction(async (tx) => {
    const [shop] = await tx.select().from(schema.shops).where(eq(schema.shops.id, input.shopId)).for("update");
    if (!shop) throw new ActionError(t("দোকান পাওয়া যায়নি"));
    // মেয়াদ বাকি থাকলে তার পর থেকে, না থাকলে আজ থেকে
    const now = new Date();
    const start = [shop.paidUntil, shop.trialEndsAt].filter((d): d is Date => !!d && d > now).sort((a, b) => +b - +a)[0] ?? now;
    const until = new Date(start);
    until.setMonth(until.getMonth() + months);
    await tx.update(schema.shops).set({ plan: plan.id, paidUntil: until }).where(eq(schema.shops.id, shop.id));
    const [p] = await tx
      .insert(schema.subscriptionPayments)
      .values({
        shopId: shop.id,
        plan: plan.id,
        months,
        amount: Math.max(0, Math.round(input.amount)),
        method: input.method?.trim() || null,
        reference: input.reference?.trim() || null,
        paidUntil: until,
        recordedBy: by.userId,
        recordedByAdmin: by.adminId,
      })
      .returning();
    return p;
  });
}

export async function subscriptionPayments(shopId: string) {
  return db
    .select()
    .from(schema.subscriptionPayments)
    .where(eq(schema.subscriptionPayments.shopId, shopId))
    .orderBy(desc(schema.subscriptionPayments.createdAt));
}

const ROLE_BN: Record<string, string> = { owner: "মালিক", manager: "ম্যানেজার", staff: "কর্মচারী" };
async function memberName(userId: string) {
  const [u] = await db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, userId));
  return u?.name ?? "";
}

export async function addMember(actor: Actor, input: { name: string; phone: string; password?: string; role: Role }) {
  const r = await addMemberInner(actor, input);
  await logActivity(actor, "member", `${r.user.name}-কে ${ROLE_BN[input.role] ?? input.role} হিসেবে যোগ`, r.user.id);
  return r;
}

export async function updateMember(actor: Actor, userId: string, input: { role?: Role; active?: boolean }) {
  await updateMemberInner(actor, userId, input);
  const name = await memberName(userId);
  const what = [input.role ? `রোল ${ROLE_BN[input.role] ?? input.role}` : "", input.active === false ? "বন্ধ" : input.active === true ? "চালু" : ""].filter(Boolean).join(", ");
  await logActivity(actor, "member", `${name}: ${what}`, userId);
}

export async function resetMemberPassword(actor: Actor, userId: string, password: string) {
  await resetMemberPasswordInner(actor, userId, password);
  await logActivity(actor, "member", `${await memberName(userId)}-এর পাসওয়ার্ড বদলানো হয়েছে`, userId);
}
