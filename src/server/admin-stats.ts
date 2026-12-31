import { t } from "@/lib/i18n";
// সুপার অ্যাডমিনের হিসাব: সব দোকান জুড়ে (এখানে shop_id ছাড়া কোয়েরি ইচ্ছাকৃত, শুধু অ্যাডমিন পাতা থেকে চলে)
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { addDays, todayDhaka } from "@/lib/format";
import { planById, subscriptionState, TRIAL_DAYS } from "@/lib/plans";
import { ActionError } from "./errors";

const SH = schema.shops;
const PAY = schema.subscriptionPayments;

export type ShopStatus = "active" | "trial" | "grace" | "expired" | "suspended";

export function shopStatus(shop: typeof SH.$inferSelect): ShopStatus {
  if (shop.suspendedAt) return "suspended";
  return subscriptionState(shop).status;
}

export async function adminShops() {
  return db
    .select({
      shop: SH,
      ownerName: sql<string | null>`(select u.name from shop_members m join users u on u.id = m.user_id where m.shop_id = "shops"."id" and m.role = 'owner' order by m.created_at limit 1)`,
      ownerPhone: sql<string | null>`(select u.phone from shop_members m join users u on u.id = m.user_id where m.shop_id = "shops"."id" and m.role = 'owner' order by m.created_at limit 1)`,
      users: sql<number>`(select count(*)::int from shop_members m where m.shop_id = "shops"."id" and m.active)`,
      sales: sql<number>`(select count(*)::int from sales s where s.shop_id = "shops"."id" and s.voided_at is null)`,
      products: sql<number>`(select count(*)::int from products p where p.shop_id = "shops"."id" and p.active)`,
      lastSale: sql<string | null>`(select max(s.created_at)::text from sales s where s.shop_id = "shops"."id")`,
      lastLogin: sql<string | null>`(select max(se.created_at)::text from sessions se where se.shop_id = "shops"."id")`,
    })
    .from(SH)
    .orderBy(desc(SH.createdAt))
    .limit(1000);
}

export type AdminShopRow = Awaited<ReturnType<typeof adminShops>>[number];

export async function adminOverview() {
  const today = todayDhaka();
  const monthFrom = `${today.slice(0, 8)}01`;
  const sixMonthsFrom = (() => {
    const d = new Date(`${monthFrom}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - 5);
    return d.toISOString().slice(0, 10);
  })();
  const from30 = addDays(today, -29);
  const [shops, revenue, newShops, recentPayments, activity] = await Promise.all([
    adminShops(),
    db
      .select({
        month: sql<string>`to_char(${PAY.createdAt} at time zone 'Asia/Dhaka', 'YYYY-MM')`,
        total: sql<number>`sum(${PAY.amount})::float8`,
        count: sql<number>`count(*)::int`,
      })
      .from(PAY)
      .where(gte(sql`(${PAY.createdAt} at time zone 'Asia/Dhaka')::date`, sixMonthsFrom))
      .groupBy(sql`1`),
    db
      .select({ date: sql<string>`((${SH.createdAt} at time zone 'Asia/Dhaka')::date)::text`, count: sql<number>`count(*)::int` })
      .from(SH)
      .where(gte(sql`(${SH.createdAt} at time zone 'Asia/Dhaka')::date`, from30))
      .groupBy(sql`1`),
    db
      .select({ p: PAY, shopName: SH.name })
      .from(PAY)
      .innerJoin(SH, eq(SH.id, PAY.shopId))
      .orderBy(desc(PAY.createdAt))
      .limit(8),
    db
      .select({
        sales7: sql<number>`count(*) filter (where ${schema.sales.createdAt} > now() - interval '7 days')::int`,
        salesToday: sql<number>`count(*) filter (where ${schema.sales.date} = ${today})::int`,
        amount30: sql<number>`coalesce(sum(${schema.sales.total}) filter (where ${schema.sales.createdAt} > now() - interval '30 days'), 0)::float8`,
        activeShops7: sql<number>`count(distinct ${schema.sales.shopId}) filter (where ${schema.sales.createdAt} > now() - interval '7 days')::int`,
      })
      .from(schema.sales)
      .where(sql`${schema.sales.voidedAt} is null`),
  ]);

  const counts: Record<ShopStatus, number> = { active: 0, trial: 0, grace: 0, expired: 0, suspended: 0 };
  let mrr = 0;
  const attention: { row: AdminShopRow; reason: string; tone: "amber" | "rose" | "slate" }[] = [];
  const now = Date.now();
  for (const r of shops) {
    const st = shopStatus(r.shop);
    counts[st]++;
    const sub = subscriptionState(r.shop);
    if (st === "active") mrr += planById(r.shop.plan)?.monthly ?? 0;
    if ((st === "trial" || st === "active") && sub.daysLeft <= 7) attention.push({ row: r, reason: `${st === "trial" ? "ট্রায়াল" : "মেয়াদ"} ${sub.daysLeft} দিনে শেষ`, tone: "amber" });
    else if (st === "grace") attention.push({ row: r, reason: "মেয়াদ শেষ, গ্রেসে চলছে", tone: "rose" });
    else if (st !== "suspended" && st !== "expired" && now - r.shop.createdAt.getTime() > 7 * 86400000 && (!r.lastSale || now - new Date(r.lastSale).getTime() > 7 * 86400000)) {
      attention.push({ row: r, reason: "৭ দিন কোনো বিক্রি নেই", tone: "slate" });
    }
  }

  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(`${sixMonthsFrom}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + i);
    const key = d.toISOString().slice(0, 7);
    const r = revenue.find((x) => x.month === key);
    return { month: key, total: r?.total ?? 0, count: r?.count ?? 0 };
  });
  const byDay = new Map(newShops.map((n) => [n.date, n.count]));
  const signups = Array.from({ length: 30 }, (_, i) => {
    const d = addDays(from30, i);
    return { date: d, count: byDay.get(d) ?? 0 };
  });
  const thisMonth = months[months.length - 1];
  const lastMonth = months[months.length - 2];
  const paidEver = shops.filter((r) => r.shop.paidUntil).length;

  return {
    total: shops.length,
    counts,
    mrr,
    thisMonth,
    lastMonth,
    months,
    signups,
    newThisWeek: signups.slice(-7).reduce((a, s) => a + s.count, 0),
    conversion: shops.length ? Math.round((paidEver / shops.length) * 100) : 0,
    attention: attention.slice(0, 8),
    recentPayments,
    activity: activity[0],
    recentShops: shops.slice(0, 5),
  };
}

export async function adminShopDetail(shopId: string) {
  const rows = await adminShops();
  const row = rows.find((r) => r.shop.id === shopId);
  if (!row) return null;
  const [members, payments, money] = await Promise.all([
    db
      .select({ name: schema.users.name, phone: schema.users.phone, role: schema.shopMembers.role, active: schema.shopMembers.active, since: schema.shopMembers.createdAt })
      .from(schema.shopMembers)
      .innerJoin(schema.users, eq(schema.users.id, schema.shopMembers.userId))
      .where(eq(schema.shopMembers.shopId, shopId))
      .orderBy(schema.shopMembers.createdAt),
    db.select().from(PAY).where(eq(PAY.shopId, shopId)).orderBy(desc(PAY.createdAt)),
    db
      .select({
        sales30: sql<number>`coalesce(sum(${schema.sales.total}) filter (where ${schema.sales.date} >= ${addDays(todayDhaka(), -29)}), 0)::float8`,
        count30: sql<number>`count(*) filter (where ${schema.sales.date} >= ${addDays(todayDhaka(), -29)})::int`,
      })
      .from(schema.sales)
      .where(and(eq(schema.sales.shopId, shopId), sql`${schema.sales.voidedAt} is null`)),
  ]);
  return { ...row, members, payments, money: money[0] };
}

export async function extendTrial(shopId: string, days: number) {
  const n = Math.round(days);
  if (!(n >= 1 && n <= 365)) throw new ActionError(t("দিন ১ থেকে ৩৬৫ এর মধ্যে"));
  const [shop] = await db.select().from(SH).where(eq(SH.id, shopId)).limit(1);
  if (!shop) throw new ActionError(t("দোকান পাওয়া যায়নি"));
  const base = shop.trialEndsAt && shop.trialEndsAt > new Date() ? shop.trialEndsAt : new Date();
  const until = new Date(base.getTime() + n * 86400000);
  await db.update(SH).set({ trialEndsAt: until }).where(eq(SH.id, shopId));
  return until;
}

export async function setShopSuspended(shopId: string, suspended: boolean) {
  const [s] = await db.update(SH).set({ suspendedAt: suspended ? new Date() : null }).where(eq(SH.id, shopId)).returning({ id: SH.id });
  if (!s) throw new ActionError(t("দোকান পাওয়া যায়নি"));
  // বন্ধ করলে সবার সেশন মুছে যায়, সাথে সাথে লগআউট
  if (suspended) await db.delete(schema.sessions).where(eq(schema.sessions.shopId, shopId));
}

export async function saveAdminNote(shopId: string, note: string) {
  await db.update(SH).set({ adminNote: note.trim().slice(0, 1000) || null }).where(eq(SH.id, shopId));
}

export { TRIAL_DAYS };
