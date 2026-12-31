import type { Metadata } from "next";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCtx } from "@/lib/auth";
import { LoginForm } from "./form";


export const metadata: Metadata = {
  title: "লগইন",
  description: "NexaStock-এ মোবাইল নম্বর আর পাসওয়ার্ড দিয়ে লগইন করুন। একবার লগইন করলে নিজে লগআউট না করা পর্যন্ত লগইন থাকে।",
  alternates: { canonical: "/login" },
};

export default async function LoginPage() {
  if (await getCtx()) redirect("/");
  return (
    <div className="card p-6">
      <h1 className="mb-4 text-xl font-semibold">{t("লগইন")}</h1>
      <LoginForm />
      <p className="mt-4 text-center text-sm text-slate-600">
        {t("নতুন দোকান?")}{" "}
        <Link href="/signup" className="font-medium text-brand-700 underline">
          {t("ফ্রি অ্যাকাউন্ট খুলুন")}
        </Link>
      </p>
    </div>
  );
}
