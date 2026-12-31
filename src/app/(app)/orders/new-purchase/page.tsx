import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { PageHeader } from "@/components/page";
import { can } from "@/lib/permissions";
import { DEFAULT_UNITS, businessType } from "@/lib/business-types";
import { PurchaseScreen } from "../../purchases/new/purchase-screen";

export default async function NewPurchaseOrderPage() {
  const ctx = await requireCtx("purchase");
  return (
    <>
      <PageHeader title={t("নতুন পারচেজ অর্ডার")} back="/orders?type=purchase" />
      <PurchaseScreen canAddProduct={can(ctx.role, "editProducts")} units={[...new Set([...(businessType(ctx.shop.businessType).units ?? []), ...DEFAULT_UNITS])]} mode="order" storageKey={`nx:po-draft:${ctx.shop.id}:${ctx.user.id}`} />
    </>
  );
}
