import { initLang } from "@/lib/i18n-server";
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await initLang();
  return <div className="min-h-dvh bg-slate-50">{children}</div>;
}
