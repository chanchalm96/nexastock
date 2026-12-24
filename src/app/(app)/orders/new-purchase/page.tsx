import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { PageHeader } from "@/components/page";
import { PurchaseScreen } from "../../purchases/new/purchase-screen";

export default async function NewPurchaseOrderPage() {
  const ctx = await requireCtx("purchase");
  return (
    <>
      <PageHeader title={t("নতুন পারচেজ অর্ডার")} back="/orders?type=purchase" />
      <PurchaseScreen mode="order" storageKey={`nx:po-draft:${ctx.shop.id}:${ctx.user.id}`} />
    </>
  );
}
