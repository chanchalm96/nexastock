import { requireCtx } from "@/lib/auth";
import { PageBody, PageHeader } from "@/components/page";
import { PurchaseReturnForm } from "./form";

export default async function NewPurchaseReturnPage() {
  await requireCtx("purchase");
  return (
    <>
      <PageHeader title="সাপ্লায়ারকে মাল ফেরত" back="/purchases/returns" />
      <PageBody>
        <PurchaseReturnForm />
      </PageBody>
    </>
  );
}
