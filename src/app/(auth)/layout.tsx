import { initLang } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { LangToggle, ThemeToggle } from "@/components/prefs";
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  await initLang();
  return (
    <main className="relative flex min-h-dvh items-center justify-center bg-gradient-to-br from-brand-50 to-white p-4">
      <div className="absolute top-4 right-4 flex gap-2"><LangToggle /><ThemeToggle /></div>
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="text-3xl font-bold tracking-tight text-slate-900">Nexa<span className="text-brand-600">Stock</span></div>
          <div className="text-slate-500">{t("দোকানের হিসাব আর স্টক")}</div>
        </div>
        {children}
      </div>
    </main>
  );
}
