import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { PageBody, PageHeader } from "@/components/page";
import { photoAiReady } from "@/server/photo-sales";
import { DEFAULT_UNITS, businessType } from "@/lib/business-types";
import { PhotoSales } from "../../sales/from-photo/photo-sales";

// কেনার খাতা বা সাপ্লায়ারের মেমোর ছবি থেকে কেনা: বিক্রির মতোই পড়া আর মেলানো, তারপর কেনার পাতায়
export default async function PurchaseFromPhotoPage() {
  const ctx = await requireCtx("purchase");
  const ready = photoAiReady();
  return (
    <>
      <PageHeader title={t("খাতার ছবি থেকে কেনা")} sub={t("কেনার খাতা বা সাপ্লায়ারের মেমোর ছবি তুলে মাল বসিয়ে দিন")} back="/purchases/new" />
      <PageBody>
        {ready ? (
          <PhotoSales
            kind="purchase"
            saleKey={`nx:purchase-draft:${ctx.shop.id}:${ctx.user.id}`}
            canAddProduct={can(ctx.role, "editProducts")}
            canBackdate
            units={[...new Set([...(businessType(ctx.shop.businessType).units ?? []), ...DEFAULT_UNITS])]}
          />
        ) : (
          <div className="card max-w-xl space-y-2 p-5 text-sm text-slate-600">
            <div className="text-base font-semibold text-slate-900">{t("ছবি পড়ার AI এখনো চালু হয়নি")}</div>
            <p>{t("দোকানের মালিক একটা ফ্রি Gemini key বানিয়ে সাইটের সেটিংসে বসালে এই সুবিধা চালু হবে।")}</p>
          </div>
        )}
      </PageBody>
    </>
  );
}
