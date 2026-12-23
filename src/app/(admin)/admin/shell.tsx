import { t } from "@/lib/i18n";
import { LangToggle, ThemeToggle } from "@/components/prefs";
// অ্যাডমিন লগইন/সেটআপ পাতার কাঠামো
export function AdminAuthShell({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-dvh items-center justify-center bg-gradient-to-br from-brand-50 to-white p-4">
      <div className="absolute top-4 right-4 flex gap-2"><LangToggle /><ThemeToggle /></div>
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="text-3xl font-bold tracking-tight text-slate-900">Nexa<span className="text-brand-600">Stock</span></div>
          <div className="text-slate-500">{t("অ্যাডমিন")}</div>
        </div>
        <div className="card space-y-4 p-6">
          <div>
            <h1 className="text-xl font-bold">{title}</h1>
            {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
          </div>
          {children}
        </div>
      </div>
    </main>
  );
}
