import Link from "next/link";
import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { PageHeader } from "@/components/page";
import { can } from "@/lib/permissions";
import { DEFAULT_UNITS, businessType } from "@/lib/business-types";
import { PurchaseScreen } from "./purchase-screen";

export default async function NewPurchasePage() {
  const ctx = await requireCtx("purchase");
  return (
    <>
      <PageHeader title={t("নতুন কেনা")} back="/purchases" actions={<Link href="/purchases/from-photo" className="btn-secondary">{t("📷 খাতার ছবি থেকে")}</Link>} />
      <PurchaseScreen canAddProduct={can(ctx.role, "editProducts")} units={[...new Set([...(businessType(ctx.shop.businessType).units ?? []), ...DEFAULT_UNITS])]} storageKey={`nx:purchase-draft:${ctx.shop.id}:${ctx.user.id}`} />
    </>
  );
}
