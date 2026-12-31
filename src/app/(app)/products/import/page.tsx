import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { getFields } from "@/server/products";
import { PageBody, PageHeader } from "@/components/page";
import { Importer } from "./importer";

export default async function ImportPage() {
  const ctx = await requireCtx("editProducts");
  const fields = await getFields(ctx.shop.id);
  return (
    <>
      <PageHeader title={t("Excel থেকে প্রোডাক্ট ইমপোর্ট")} back="/products" />
      <PageBody>
        <Importer fields={fields.map((f) => ({ key: f.key, label: f.label }))} />
      </PageBody>
    </>
  );
}
