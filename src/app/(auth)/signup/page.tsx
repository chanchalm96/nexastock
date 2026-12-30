import type { Metadata } from "next";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCtx } from "@/lib/auth";
import { BUSINESS_TYPES } from "@/lib/business-types";
import { TRIAL_DAYS } from "@/lib/plans";
import { toBn } from "@/lib/format";
import { SignupForm } from "./form";


export const metadata: Metadata = {
  title: "ফ্রি অ্যাকাউন্ট খুলুন",
  description: "আপনার দোকানের জন্য NexaStock অ্যাকাউন্ট খুলুন। বিক্রি, স্টক, বাকি আর হিসাব এক জায়গায়। প্রথম ৩০ দিন ফ্রি, কোনো কার্ড লাগবে না।",
  alternates: { canonical: "/signup" },
};

export default async function SignupPage() {
  if (await getCtx()) redirect("/");
  return (
    <div className="card p-6">
      <h1 className="text-xl font-semibold">{t("নতুন দোকান খুলুন")}</h1>
      <p className="mb-4 text-sm text-slate-500">{t("প্রথম")} {toBn(TRIAL_DAYS)} {t("দিন ফ্রি। কোনো কার্ড লাগবে না।")}</p>
      <SignupForm types={BUSINESS_TYPES.map((b) => ({ id: b.id, label: b.label, fields: b.fields.map((f) => f.label) }))} />
      <p className="mt-4 text-center text-sm text-slate-600">
        {t("আগে থেকে অ্যাকাউন্ট আছে?")}{" "}
        <Link href="/login" className="font-medium text-brand-700 underline">{t("লগইন")}</Link>
      </p>
    </div>
  );
}
