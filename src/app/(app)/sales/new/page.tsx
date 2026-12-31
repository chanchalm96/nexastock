import Link from "next/link";
import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/page";
import { peekNumber } from "@/lib/counters";
import { SaleScreen } from "./sale-screen";
import { topProductIds } from "@/server/restock";
import { DEFAULT_UNITS, businessType } from "@/lib/business-types";

export default async function NewSalePage() {
  const ctx = await requireCtx("sell");
  const [nextNo, topIds] = await Promise.all([peekNumber(ctx.shop.id, "invoice"), topProductIds(ctx.shop.id).catch(() => [])]);
  return (
    <>
      <PageHeader title={t("নতুন বিক্রি")} actions={<Link href="/sales/from-photo" className="btn-secondary">{t("📷 খাতার ছবি থেকে")}</Link>} />
      <SaleScreen topIds={topIds} nextNo={nextNo} storageKey={`nx:sale-draft:${ctx.shop.id}:${ctx.user.id}`} canBackdate={can(ctx.role, "viewCost")} allowBelowCost={!!ctx.shop.settings.allowBelowCost} blockNoStock={!!ctx.shop.settings.blockNoStock} canAddProduct={can(ctx.role, "editProducts")} units={[...new Set([...(businessType(ctx.shop.businessType).units ?? []), ...DEFAULT_UNITS])]} />
    </>
  );
}
