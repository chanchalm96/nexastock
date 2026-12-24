import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/page";
import { peekNumber } from "@/lib/counters";
import { SaleScreen } from "../../sales/new/sale-screen";
import { DEFAULT_UNITS, businessType } from "@/lib/business-types";

export default async function NewSalesOrderPage() {
  const ctx = await requireCtx("sell");
  const nextNo = await peekNumber(ctx.shop.id, "sales_order");
  return (
    <>
      <PageHeader title={t("নতুন সেলস অর্ডার")} back="/orders" />
      <SaleScreen
        nextNo={nextNo}
        mode="order"
        storageKey={`nx:order-draft:${ctx.shop.id}:${ctx.user.id}`}
        canBackdate={can(ctx.role, "viewCost")} allowBelowCost={!!ctx.shop.settings.allowBelowCost}
        canAddProduct={can(ctx.role, "editProducts")}
        units={[...new Set([...(businessType(ctx.shop.businessType).units ?? []), ...DEFAULT_UNITS])]}
      />
    </>
  );
}
