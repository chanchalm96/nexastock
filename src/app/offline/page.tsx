import { t } from "@/lib/i18n";
import { initLang } from "@/lib/i18n-server";

// নেট না থাকলে যে পাতা আগে খোলা হয়নি, তার জায়গায় এটা দেখায়
export default async function OfflinePage() {
  await initLang();
  return (
    <div className="mx-auto max-w-md space-y-4 p-6 text-center">
      <div className="text-4xl">📶</div>
      <h1 className="text-xl font-semibold">{t("নেট নেই")}</h1>
      <p className="text-slate-600">{t("এই পাতা খুলতে নেট লাগবে। নেট ছাড়াও বিক্রি করা যায়, বিক্রি ফোনে জমা থাকে আর নেট এলে নিজে থেকে যায়।")}</p>
      <div className="flex justify-center gap-2">
        <a href="/sales/new" className="btn-primary">{t("+ নতুন বিক্রি")}</a>
        <a href="/sales/pending" className="btn-secondary">{t("জমা থাকা বিক্রি")}</a>
      </div>
    </div>
  );
}
