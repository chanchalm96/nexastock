import Link from "next/link";
import { AdminAuthShell } from "../shell";
import { AdminSetupForm } from "./form";

export const metadata = { title: "অ্যাডমিন পাসওয়ার্ড · NexaStock", robots: { index: false } };

export default function AdminSetupPage() {
  return (
    <AdminAuthShell title="অ্যাডমিন পাসওয়ার্ড দিন" sub="যে ইমেইলে অ্যাডমিন চালু করা আছে সেটা দিয়ে নিজের পাসওয়ার্ড বেছে নিন। এটা একবারই করা যায়।">
      <AdminSetupForm />
      <p className="text-center text-sm text-slate-500">
        পাসওয়ার্ড আগেই দেওয়া? <Link href="/admin/login" className="text-brand-700 underline">লগইন</Link>
      </p>
    </AdminAuthShell>
  );
}
