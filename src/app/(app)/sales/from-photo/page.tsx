import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { PageBody, PageHeader } from "@/components/page";
import { photoAiReady } from "@/server/photo-sales";
import { DEFAULT_UNITS, businessType } from "@/lib/business-types";
import { PhotoSales } from "./photo-sales";

export default async function FromPhotoPage() {
  const ctx = await requireCtx("sell");
  const ready = photoAiReady();
  return (
    <>
      <PageHeader title={t("খাতার ছবি থেকে বিক্রি")} sub={t("সারাদিনের হাতে লেখা বিক্রি একবার ছবি তুলে বসিয়ে দিন")} back="/sales/new" />
      <PageBody>
        {ready ? (
          <PhotoSales
            saleKey={`nx:sale-draft:${ctx.shop.id}:${ctx.user.id}`}
            canAddProduct={can(ctx.role, "editProducts")}
            canBackdate={can(ctx.role, "viewCost")}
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
