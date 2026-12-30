import type { Metadata } from "next";
import { lowStockCount } from "@/server/products";
import { logoVersion } from "@/server/logo";
import { t, trList } from "@/lib/i18n";
import Link from "next/link";
import { requireCtx } from "@/lib/auth";
import { can, canSeeCost, ROLE_LABELS, type Action } from "@/lib/permissions";
import { subscriptionState } from "@/lib/plans";
import { toBn } from "@/lib/format";
import { Sidebar, type NavItem } from "@/components/nav";
import { logoutAction } from "../(auth)/actions";
import { shopAlerts } from "@/server/alerts";
import { hasRecoveryCode } from "@/server/recovery";
import { tk } from "@/lib/format";
import type { BellItem } from "@/components/alerts-bell";
import { OfflineAgent } from "@/components/offline-agent";
import { APP_APK_URL } from "@/lib/app-release";

const NAV: (NavItem & { need?: Action })[] = trList([
  { href: "/", label: "ড্যাশবোর্ড", icon: "home", group: "ব্যবসা" },
  { href: "/sales/new", label: "নতুন বিক্রি", icon: "sale", need: "sell", group: "ব্যবসা" },
  { href: "/sales", label: "বিক্রির তালিকা", icon: "sales", need: "sell", group: "ব্যবসা" },
  { href: "/quotations", label: "কোটেশন", icon: "quote", need: "sell", group: "ব্যবসা" },
  { href: "/orders", label: "অর্ডার", icon: "order", need: "sell", group: "ব্যবসা" },
  { href: "/returns", label: "বিক্রি ফেরত", icon: "returns", need: "sell", group: "ব্যবসা" },
  { href: "/purchases", label: "কেনা", icon: "purchase", need: "purchase", group: "ব্যবসা" },
  { href: "/products", label: "প্রোডাক্ট ও স্টক", icon: "products", need: "viewProducts", group: "ব্যবসা" },
  { href: "/parties", label: "কাস্টমার ও সাপ্লায়ার", icon: "parties", need: "editParties", group: "ব্যবসা" },
  { href: "/dues", label: "বাকির খাতা", icon: "dues", need: "collectDue", group: "হিসাব" },
  { href: "/expenses", label: "খরচ", icon: "expense", need: "expense", group: "হিসাব" },
  { href: "/cash", label: "ক্যাশ", icon: "cash", need: "reports", group: "হিসাব" },
  { href: "/daybook", label: "দিনের হিসাব", icon: "daybook", need: "reports", group: "হিসাব" },
  { href: "/reports", label: "রিপোর্ট", icon: "reports", need: "reports", group: "হিসাব" },
  { href: "/settings", label: "সেটিংস", icon: "settings", need: "settings", group: "ম্যানেজমেন্ট" },
  { href: "/users", label: "ইউজার", icon: "users", need: "users", group: "ম্যানেজমেন্ট" },
  { href: "/activity", label: "কে কী বদলাল", icon: "activity", need: "users", group: "ম্যানেজমেন্ট" },
  { href: "/subscription", label: "সাবস্ক্রিপশন", icon: "subscription", need: "subscription", group: "ম্যানেজমেন্ট" },
  { href: "/support", label: "সাপোর্ট", icon: "support", group: "ম্যানেজমেন্ট" },
  { href: APP_APK_URL, label: "Android অ্যাপ নামান", icon: "app", group: "ম্যানেজমেন্ট" },
]);


// দোকানের ভেতরের পাতা সার্চ ইঞ্জিনে যাবে না
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireCtx();
  const items = NAV.filter((n) => !n.need || can(ctx.role, n.need)).map(({ need: _n, ...rest }) => rest);
  // মেনু আর ঘণ্টার জন্য দরকারি সব কোয়েরি একসাথে চালানো (একটার পর একটা চালালে প্রতিটায় ডাটাবেস পর্যন্ত আসা-যাওয়ার সময় যোগ হয়)
  const [low, logoV, raw, hasCode] = await Promise.all([
    can(ctx.role, "viewProducts") ? lowStockCount(ctx.shop.id).catch(() => 0) : Promise.resolve(0),
    logoVersion(ctx.shop.id).catch(() => null),
    shopAlerts(ctx.shop.id, { stock: can(ctx.role, "viewProducts"), dues: can(ctx.role, "collectDue") }).catch(() => []),
    ctx.role === "owner" ? hasRecoveryCode(ctx.user.id).catch(() => true) : Promise.resolve(true),
  ]);
  // কম স্টকের সংখ্যা মেনুতে
  if (low) {
    const p = items.find((i) => i.href === "/products");
    if (p) p.badge = toBn(low);
  }
  if (ctx.isSuperAdmin) items.push({ href: "/admin", label: t("সুপার অ্যাডমিন"), icon: "admin", group: t("ম্যানেজমেন্ট") });
  const sub = subscriptionState(ctx.shop);

  // ঘণ্টার খবর
  const alerts: BellItem[] = raw.map((a) =>
    a.kind === "out"
      ? { sig: a.sig, href: a.href, tone: "red" as const, text: t("{0}টা মালের স্টক শেষ।", toBn(a.count ?? 0)) }
      : a.kind === "low"
        ? { sig: a.sig, href: a.href, tone: "amber" as const, text: t("{0}টা মালের স্টক কমে এসেছে।", toBn(a.count ?? 0)) }
        : a.kind === "promise"
          ? { sig: a.sig, href: a.href, tone: "amber" as const, text: t("{0} জনের আজ বা আগে বাকি দেওয়ার কথা ({1})।", toBn(a.count ?? 0), tk(a.amount ?? 0)) }
        : a.kind === "expiry"
          ? { sig: a.sig, href: a.href, tone: (a.amount ? "red" : "amber") as "red" | "amber", text: a.amount ? t("{0}টা মালের মেয়াদ শেষ, {1}টা ৩০ দিনের মধ্যে শেষ হবে।", toBn(a.amount), toBn(a.count ?? 0)) : t("{0}টা মালের মেয়াদ ৩০ দিনের মধ্যে শেষ হবে।", toBn(a.count ?? 0)) }
        : { sig: a.sig, href: a.href, tone: "amber" as const, text: t("{0} জন কাস্টমারের কাছে {1} বাকি, ৩০ দিনে কোনো লেনদেন নেই।", toBn(a.count ?? 0), tk(a.amount ?? 0)) },
  );
  if (can(ctx.role, "subscription") && sub.daysLeft <= 7) {
    alerts.unshift({ sig: `sub:${sub.status}:${sub.daysLeft}`, href: "/subscription", tone: "red", text: sub.status === "expired" || sub.status === "grace" ? t("সাবস্ক্রিপশনের মেয়াদ শেষ।") : t("সাবস্ক্রিপশনের আর {0} দিন বাকি।", toBn(sub.daysLeft)) });
  }
  if (!hasCode) {
    alerts.push({ sig: "code", href: "/account", tone: "slate", text: t("পাসওয়ার্ড ভুলে গেলে ফেরত পেতে রিকভারি কোড বানিয়ে রাখুন।") });
  }

  let banner: React.ReactNode = null;
  if (sub.status === "expired") {
    banner = <>{t("সাবস্ক্রিপশনের মেয়াদ শেষ। আগের হিসাব দেখা যাবে, কিন্তু নতুন এন্ট্রি দিতে পেমেন্ট করুন।")}</>;
  } else if (sub.status === "grace") {
    banner = <>{t("সাবস্ক্রিপশনের মেয়াদ শেষ হয়েছে। কয়েকদিনের মধ্যে পেমেন্ট না করলে নতুন এন্ট্রি বন্ধ হয়ে যাবে।")}</>;
  } else if (sub.daysLeft <= 7) {
    banner = <>{sub.status === "trial" ? t("ফ্রি ট্রায়াল") : t("সাবস্ক্রিপশন")} {t("আর")} {toBn(sub.daysLeft)} {t("দিন বাকি।")}</>;
  }

  return (
    <div className="flex min-h-dvh">
      {/* প্রোডাক্ট তালিকা ব্রাউজারে রাখার জন্য কোন দোকান, কেনা দাম দেখা যায় কিনা */}
      <div id="nx-ctx" hidden data-shop={ctx.shop.id} data-user={ctx.user.id} data-cost={canSeeCost(ctx.role, ctx.shop.settings) ? "1" : "0"} />
      <Sidebar items={items} shopName={ctx.shop.name} shopLogo={logoV ? `/api/shop-logo?v=${logoV}` : null} shopCrop={ctx.shop.settings.logoCrop ?? null} userName={ctx.user.name} userPhone={ctx.user.phone} alerts={alerts} alertsKey={`nx:seen-alerts:${ctx.shop.id}:${ctx.user.id}`} roleLabel={ROLE_LABELS[ctx.role]} logout={logoutAction} />
      <div className="min-w-0 flex-1 pt-14 pb-20 lg:pt-0 lg:pb-0">
        {banner && (
          <div className="no-print bg-amber-50 px-4 py-2 text-sm text-amber-800">
            {banner}{" "}
            {can(ctx.role, "subscription") && <Link href="/subscription" className="font-medium underline">{t("বিস্তারিত")}</Link>}
          </div>
        )}
        {children}
      </div>
      <OfflineAgent />
    </div>
  );
}
