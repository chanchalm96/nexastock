import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { PageBody, PageHeader } from "@/components/page";
import { PartyForm } from "../party-form";
import { partyCategorySuggestions } from "@/server/parties";

export default async function NewPartyPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const ctx = await requireCtx("editParties");
  const { type } = await searchParams;
  const categories = await partyCategorySuggestions(ctx.shop.id, ctx.shop.businessType);
  return (
    <>
      <PageHeader title={t("নতুন কাস্টমার / সাপ্লায়ার")} back="/parties" />
      <PageBody>
        <PartyForm defaultType={type === "supplier" ? "supplier" : "customer"} allowSupplier={can(ctx.role, "purchase")} categories={categories} />
      </PageBody>
    </>
  );
}
