import { FileText, ClipboardList,
  BarChart3, BookOpen, CalendarDays, CreditCard, KeyRound, LayoutDashboard, LogOut, Menu, Package, Plus, Receipt,
  ReceiptText, Settings, Headset, ShieldCheck, ShoppingCart, Star, Store, Undo2, UserCircle, Users, Wallet, Banknote, History, Smartphone } from "lucide-react";
import type { SVGProps } from "react";

// "SALE" লেখা ট্যাগ (নিজের আঁকা, অন্য আইকনের মতো একই দাগ, রং লেখার রং ধরে)
export function SaleTag({ className, strokeWidth = 1.8, ...rest }: SVGProps<SVGSVGElement> & { strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...rest}>
      <g transform="rotate(-35 12 12)">
        <path d="M23 12 18 6.4H3.2a1.6 1.6 0 0 0-1.6 1.6v8a1.6 1.6 0 0 0 1.6 1.6H18Z" />
        <circle cx="18.4" cy="12" r="1.05" />
        <path
          strokeWidth={Number(strokeWidth) * 0.62}
          d="M6.6 10.6Q6.4 10.2 5.5 10.2Q4.4 10.2 4.4 11.1Q4.4 11.9 5.5 12Q6.6 12.1 6.6 12.9Q6.6 13.8 5.5 13.8Q4.6 13.8 4.4 13.4M7.3 13.8 8.4 10.2 9.5 13.8M7.75 12.6H9.05M10.2 10.2V13.8H12M14.7 10.2H12.7V13.8H14.7M12.7 12H14.3"
        />
      </g>
    </svg>
  );
}

// মেনুর আইকন: নাম দিয়ে খোঁজা হয়, যাতে সার্ভার থেকে ক্লায়েন্টে শুধু নাম যায়
export const ICONS = {
  home: LayoutDashboard,
  sale: SaleTag,
  sales: ReceiptText,
  returns: Undo2,
  quote: FileText,
  order: ClipboardList,
  purchase: ShoppingCart,
  products: Package,
  parties: Users,
  dues: BookOpen,
  expense: Wallet,
  cash: Banknote,
  daybook: CalendarDays,
  reports: BarChart3,
  settings: Settings,
  users: KeyRound,
  subscription: Star,
  account: UserCircle,
  admin: ShieldCheck,
  shop: Store,
  payment: CreditCard,
  support: Headset,
  app: Smartphone,
  activity: History,
  logout: LogOut,
  menu: Menu,
  plus: Plus,
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  const C = ICONS[name];
  return <C className={className} strokeWidth={1.8} aria-hidden />;
}
