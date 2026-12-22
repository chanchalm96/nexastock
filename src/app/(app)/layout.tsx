import Link from "next/link";
import { requireCtx } from "@/lib/auth";
import { can, ROLE_LABELS, type Action } from "@/lib/permissions";
import { subscriptionState } from "@/lib/plans";
import { toBn } from "@/lib/format";
import { Sidebar, type NavItem } from "@/components/nav";
import { logoutAction } from "../(auth)/actions";

const NAV: (NavItem & { need?: Action })[] = [
  { href: "/", label: "ড্যাশবোর্ড", icon: "🏠" },
  { href: "/sales/new", label: "নতুন বিক্রি", icon: "🧾", need: "sell" },
  { href: "/sales", label: "বিক্রির তালিকা", icon: "📄", need: "sell" },
  { href: "/returns", label: "বিক্রি ফেরত", icon: "↩️", need: "sell" },
  { href: "/purchases", label: "কেনা", icon: "🛒", need: "purchase" },
  { href: "/products", label: "প্রোডাক্ট ও স্টক", icon: "📦", need: "viewProducts" },
  { href: "/parties", label: "কাস্টমার ও সাপ্লায়ার", icon: "👥", need: "editParties" },
  { href: "/dues", label: "বাকির খাতা", icon: "📒", need: "collectDue" },
  { href: "/expenses", label: "খরচ", icon: "💸", need: "expense" },
  { href: "/cash", label: "ক্যাশ", icon: "💰", need: "reports" },
  { href: "/daybook", label: "দিনের হিসাব", icon: "📅", need: "reports" },
  { href: "/reports", label: "রিপোর্ট", icon: "📊", need: "reports" },
  { href: "/settings", label: "সেটিংস", icon: "⚙️", need: "settings" },
  { href: "/users", label: "ইউজার", icon: "🔑", need: "users" },
  { href: "/subscription", label: "সাবস্ক্রিপশন", icon: "⭐", need: "subscription" },
  { href: "/account", label: "আমার অ্যাকাউন্ট", icon: "👤" },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireCtx();
  const items = NAV.filter((n) => !n.need || can(ctx.role, n.need)).map(({ need: _n, ...rest }) => rest);
  if (ctx.isSuperAdmin) items.push({ href: "/admin", label: "সব দোকান (অ্যাডমিন)", icon: "🛡️" });
  const sub = subscriptionState(ctx.shop);

  let banner: React.ReactNode = null;
  if (sub.status === "expired") {
    banner = <>সাবস্ক্রিপশনের মেয়াদ শেষ। আগের হিসাব দেখা যাবে, কিন্তু নতুন এন্ট্রি দিতে পেমেন্ট করুন।</>;
  } else if (sub.status === "grace") {
    banner = <>সাবস্ক্রিপশনের মেয়াদ শেষ হয়েছে। কয়েকদিনের মধ্যে পেমেন্ট না করলে নতুন এন্ট্রি বন্ধ হয়ে যাবে।</>;
  } else if (sub.daysLeft <= 7) {
    banner = <>{sub.status === "trial" ? "ফ্রি ট্রায়াল" : "সাবস্ক্রিপশন"} আর {toBn(sub.daysLeft)} দিন বাকি।</>;
  }

  return (
    <div className="flex min-h-dvh">
      {/* প্রোডাক্ট তালিকা ব্রাউজারে রাখার জন্য কোন দোকান, কেনা দাম দেখা যায় কিনা */}
      <div id="nx-ctx" hidden data-shop={ctx.shop.id} data-cost={can(ctx.role, "viewCost") ? "1" : "0"} />
      <Sidebar items={items} shopName={ctx.shop.name} userName={ctx.user.name} roleLabel={ROLE_LABELS[ctx.role]} logout={logoutAction} />
      <div className="min-w-0 flex-1 pb-20 lg:pb-0">
        {banner && (
          <div className="no-print bg-amber-50 px-4 py-2 text-sm text-amber-800">
            {banner}{" "}
            {can(ctx.role, "subscription") && <Link href="/subscription" className="font-medium underline">বিস্তারিত</Link>}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
