import { requireCtx } from "@/lib/auth";
import { PageHeader } from "@/components/page";
import { PurchaseScreen } from "./purchase-screen";

export default async function NewPurchasePage() {
  const ctx = await requireCtx("purchase");
  return (
    <>
      <PageHeader title="নতুন কেনা" back="/purchases" />
      <PurchaseScreen storageKey={`nx:purchase-draft:${ctx.shop.id}:${ctx.user.id}`} />
    </>
  );
}
