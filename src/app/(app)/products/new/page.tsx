import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getCategories, getFields } from "@/server/products";
import { DEFAULT_UNITS } from "@/lib/business-types";
import { PageBody, PageHeader } from "@/components/page";
import { ProductForm } from "../product-form";

export default async function NewProductPage() {
  const ctx = await requireCtx("editProducts");
  const [fields, cats] = await Promise.all([getFields(ctx.shop.id), getCategories(ctx.shop.id)]);
  return (
    <>
      <PageHeader title={t("নতুন প্রোডাক্ট")} back="/products" />
      <PageBody>
        <ProductForm
          fields={fields.map((f) => ({ key: f.key, label: f.label, type: f.type, options: f.options }))}
          categories={cats.map((c) => ({ id: c.id, name: c.name }))}
          units={DEFAULT_UNITS}
          showCost={can(ctx.role, "viewCost")}
        />
      </PageBody>
    </>
  );
}
