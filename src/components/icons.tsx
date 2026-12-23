import { FileText, ClipboardList,
  BarChart3, BookOpen, CalendarDays, CreditCard, KeyRound, LayoutDashboard, LogOut, Menu, Package, Plus, Receipt,
  ReceiptText, Settings, ShieldCheck, ShoppingCart, Star, Store, Undo2, UserCircle, Users, Wallet, Banknote,
} from "lucide-react";

// মেনুর আইকন: নাম দিয়ে খোঁজা হয়, যাতে সার্ভার থেকে ক্লায়েন্টে শুধু নাম যায়
export const ICONS = {
  home: LayoutDashboard,
  sale: Receipt,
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
  logout: LogOut,
  menu: Menu,
  plus: Plus,
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  const C = ICONS[name];
  return <C className={className} strokeWidth={1.8} aria-hidden />;
}
