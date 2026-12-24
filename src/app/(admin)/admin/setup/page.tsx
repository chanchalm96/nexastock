import { initLang } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { AdminAuthShell } from "../shell";
import { AdminSetupForm } from "./form";

export const metadata = { title: "Admin · NexaStock", robots: { index: false } };

export default async function AdminSetupPage() {
  await initLang();
  return (
    <AdminAuthShell title={t("অ্যাডমিন পাসওয়ার্ড দিন")} sub={t("যে ইমেইলে অ্যাডমিন চালু করা আছে সেটা দিয়ে নিজের পাসওয়ার্ড বেছে নিন। এটা একবারই করা যায়।")}>
      <AdminSetupForm />
      <p className="text-center text-sm text-slate-500">
        {t("পাসওয়ার্ড আগেই দেওয়া?")} <Link href="/admin/login" className="text-brand-700 underline">{t("লগইন")}</Link>
      </p>
    </AdminAuthShell>
  );
}
