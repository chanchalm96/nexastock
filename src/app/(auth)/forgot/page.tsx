import type { Metadata } from "next";
import { initLang } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { ForgotForm } from "./form";


export const metadata: Metadata = { title: "পাসওয়ার্ড ভুলে গেছেন?", robots: { index: false, follow: true } };

export default async function ForgotPage() {
  await initLang();
  const support = process.env.SUPPORT_PHONE;
  return (
    <div className="card p-6">
      <h1 className="mb-2 text-xl font-semibold">{t("পাসওয়ার্ড ভুলে গেছেন?")}</h1>
      <p className="mb-4 text-sm text-slate-600">{t("আগে \"আমার অ্যাকাউন্ট\" পাতা থেকে যে রিকভারি কোড লিখে রেখেছিলেন সেটা দিন।")}</p>
      <ForgotForm />
      <div className="mt-4 space-y-1 text-center text-sm text-slate-600">
        <p>{t("কর্মচারী হলে দোকানের মালিককে বলুন, তিনি নতুন পাসওয়ার্ড দিতে পারবেন।")}</p>
        <p>{t("মালিক আর কোড না থাকলে")} {support ? <>{t("NexaStock সাপোর্টে ফোন করুন:")} {support}</> : t("NexaStock সাপোর্টের সাথে যোগাযোগ করুন")}।</p>
        <p><Link href="/login" className="font-medium text-brand-700 underline">{t("লগইনে ফিরে যান")}</Link></p>
      </div>
    </div>
  );
}
