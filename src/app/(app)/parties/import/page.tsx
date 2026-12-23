import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { PageBody, PageHeader } from "@/components/page";
import { PartyImporter } from "./importer";

export default async function PartyImportPage() {
  await requireCtx("purchase");
  return (
    <>
      <PageHeader title={t("Excel থেকে কাস্টমার ও সাপ্লায়ার")} back="/parties" />
      <PageBody>
        <PartyImporter />
      </PageBody>
    </>
  );
}
