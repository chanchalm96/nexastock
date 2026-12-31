import { trList } from "./i18n";
// সাবস্ক্রিপশন প্যাকেজ। দাম এখনো চূড়ান্ত নয় (চানচল ঠিক করবে), এখান থেকে বদলানো যায়।
export type Plan = { id: string; label: string; monthly: number; maxUsers: number };

export const TRIAL_DAYS = 30;
export const GRACE_DAYS = 7;

export const PLANS: Plan[] = trList([
  { id: "starter", label: "স্টার্টার", monthly: 29900, maxUsers: 2 },
  { id: "business", label: "বিজনেস", monthly: 49900, maxUsers: 5 },
  { id: "pro", label: "প্রো", monthly: 79900, maxUsers: 15 },
])

export function planById(id: string): Plan | undefined {
  return PLANS.find((p) => p.id === id);
}

export function maxUsersFor(plan: string): number {
  if (plan === "trial") return 3;
  return planById(plan)?.maxUsers ?? 1;
}

export type SubState = {
  status: "trial" | "active" | "grace" | "expired";
  endsAt: Date | null;
  daysLeft: number;
};

export function subscriptionState(
  shop: { plan: string; trialEndsAt: Date | null; paidUntil: Date | null },
  now = new Date(),
): SubState {
  const day = 86400000;
  const paid = shop.paidUntil;
  const trial = shop.trialEndsAt;
  // যেটার মেয়াদ পরে শেষ হয় সেটাই ধরা হয়
  const end = paid && (!trial || paid > trial) ? paid : trial;
  if (!end) return { status: "expired", endsAt: null, daysLeft: 0 };
  const daysLeft = Math.ceil((end.getTime() - now.getTime()) / day);
  if (end > now) return { status: end === paid ? "active" : "trial", endsAt: end, daysLeft };
  if (now.getTime() - end.getTime() < GRACE_DAYS * day) return { status: "grace", endsAt: end, daysLeft };
  return { status: "expired", endsAt: end, daysLeft };
}
