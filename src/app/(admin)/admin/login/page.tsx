import { initLang } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/admin-auth";
import { AdminAuthShell } from "../shell";
import { AdminLoginForm } from "./form";

export const metadata = { title: "Admin · NexaStock", robots: { index: false } };

export default async function AdminLoginPage() {
  await initLang();
  if (await getAdmin()) redirect("/admin");
  return (
    <AdminAuthShell title={t("অ্যাডমিন লগইন")}>
      <AdminLoginForm />
      <p className="text-center text-sm text-slate-500">
        {t("প্রথমবার?")} <Link href="/admin/setup" className="text-brand-700 underline">{t("পাসওয়ার্ড দিন")}</Link>
      </p>
    </AdminAuthShell>
  );
}
