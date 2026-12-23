import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/admin-auth";
import { AdminAuthShell } from "../shell";
import { AdminLoginForm } from "./form";

export const metadata = { title: "অ্যাডমিন লগইন · NexaStock", robots: { index: false } };

export default async function AdminLoginPage() {
  if (await getAdmin()) redirect("/admin");
  return (
    <AdminAuthShell title="অ্যাডমিন লগইন">
      <AdminLoginForm />
      <p className="text-center text-sm text-slate-500">
        প্রথমবার? <Link href="/admin/setup" className="text-brand-700 underline">পাসওয়ার্ড দিন</Link>
      </p>
    </AdminAuthShell>
  );
}
