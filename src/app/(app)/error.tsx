"use client";

import { t } from "@/lib/i18n";
// কোনো পেজে অপ্রত্যাশিত সমস্যা হলে পুরো অ্যাপ সাদা না হয়ে এই বার্তা দেখায়
export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md p-6 text-center">
      <div className="card space-y-3 p-6">
        <div className="text-lg font-semibold">{t("কিছু একটা সমস্যা হয়েছে")}</div>
        <p className="text-sm text-slate-600">{t("নেট সংযোগ দেখে আবার চেষ্টা করুন। বিক্রির ড্রাফট থাকলে সেটা ফোনেই রাখা আছে।")}</p>
        <div className="flex justify-center gap-2">
          <button className="btn-primary" onClick={() => reset()}>{t("আবার চেষ্টা")}</button>
          <a href="/" className="btn-secondary">{t("ড্যাশবোর্ড")}</a>
        </div>
      </div>
    </div>
  );
}
