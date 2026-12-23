import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { PageBody, PageHeader } from "@/components/page";
import { PartyForm } from "../party-form";

export default async function NewPartyPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const ctx = await requireCtx("editParties");
  const { type } = await searchParams;
  return (
    <>
      <PageHeader title={t("নতুন কাস্টমার / সাপ্লায়ার")} back="/parties" />
      <PageBody>
        <PartyForm defaultType={type === "supplier" ? "supplier" : "customer"} allowSupplier={can(ctx.role, "purchase")} />
      </PageBody>
    </>
  );
}
