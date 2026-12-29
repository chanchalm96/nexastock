import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { PageBody, PageHeader } from "@/components/page";
import { PendingList } from "./pending-list";

export default async function PendingSalesPage() {
  await requireCtx("sell");
  return (
    <>
      <PageHeader title={t("নেট ছাড়া করা বিক্রি")} sub={t("ফোনে জমা আছে, নেট এলে নিজে থেকে সার্ভারে যাবে")} />
      <PageBody>
        <PendingList />
      </PageBody>
    </>
  );
}
