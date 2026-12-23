import Link from "next/link";
import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/page";
import { SaleScreen } from "./sale-screen";
import { DEFAULT_UNITS, businessType } from "@/lib/business-types";

export default async function NewSalePage() {
  const ctx = await requireCtx("sell");
  return (
    <>
      <PageHeader title={t("নতুন বিক্রি")} actions={<Link href="/sales/from-photo" className="btn-secondary">{t("📷 খাতার ছবি থেকে")}</Link>} />
      <SaleScreen storageKey={`nx:sale-draft:${ctx.shop.id}:${ctx.user.id}`} canBackdate={can(ctx.role, "viewCost")} canAddProduct={can(ctx.role, "editProducts")} units={[...new Set([...(businessType(ctx.shop.businessType).units ?? []), ...DEFAULT_UNITS])]} />
    </>
  );
}
