import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { PageBody, PageHeader } from "@/components/page";
import { PurchaseReturnForm } from "./form";

export default async function NewPurchaseReturnPage() {
  await requireCtx("purchase");
  return (
    <>
      <PageHeader title={t("সাপ্লায়ারকে মাল ফেরত")} back="/purchases/returns" />
      <PageBody>
        <PurchaseReturnForm />
      </PageBody>
    </>
  );
}
