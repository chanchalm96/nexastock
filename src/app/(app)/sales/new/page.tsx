import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/page";
import { SaleScreen } from "./sale-screen";

export default async function NewSalePage() {
  const ctx = await requireCtx("sell");
  return (
    <>
      <PageHeader title={t("নতুন বিক্রি")} />
      <SaleScreen storageKey={`nx:sale-draft:${ctx.shop.id}:${ctx.user.id}`} canBackdate={can(ctx.role, "viewCost")} />
    </>
  );
}
