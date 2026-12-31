import { Headset, Mail, Phone } from "lucide-react";
import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { toBn } from "@/lib/format";
import { PageBody, PageHeader } from "@/components/page";

// সাপোর্ট: আপাতত ফোন আর ইমেইল (চানচলের দেওয়া)
const PHONE = "01719854500";
const EMAIL = "support@nexastock.com";

export default async function SupportPage() {
  await requireCtx();
  return (
    <>
      <PageHeader title={t("সাপোর্ট")} />
      <PageBody className="space-y-4">
        <div className="card flex items-center gap-4 p-5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-ink-900"><Headset className="h-6 w-6" /></span>
          <div className="min-w-0">
            <div className="text-lg font-semibold text-slate-900">{t("সাহায্য দরকার?")}</div>
            <p className="text-sm text-slate-500">{t("কোনো সমস্যা হলে বা কিছু জানতে চাইলে ফোন করুন বা ইমেইল করুন।")}</p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <a href={`tel:+88${PHONE}`} className="card flex items-center gap-4 p-5 transition hover:border-brand-500">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Phone className="h-5 w-5" /></span>
            <div className="min-w-0">
              <div className="text-sm text-slate-500">{t("ফোন করুন")}</div>
              <div className="text-lg font-semibold tracking-wide text-slate-900">{toBn(PHONE)}</div>
            </div>
          </a>
          <a href={`mailto:${EMAIL}`} className="card flex items-center gap-4 p-5 transition hover:border-brand-500">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600"><Mail className="h-5 w-5" /></span>
            <div className="min-w-0">
              <div className="text-sm text-slate-500">{t("ইমেইল করুন")}</div>
              <div className="truncate text-lg font-semibold text-slate-900">{EMAIL}</div>
            </div>
          </a>
        </div>
      </PageBody>
    </>
  );
}
