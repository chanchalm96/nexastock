import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireCtx } from "@/lib/auth";
import { getCategories } from "@/server/products";
import { businessType } from "@/lib/business-types";
import { PageBody, PageHeader } from "@/components/page";
import { CategoriesForm, FieldsForm, ShopForm } from "./forms";

export default async function SettingsPage() {
  const ctx = await requireCtx("settings");
  const [fields, cats] = await Promise.all([
    db.select().from(schema.productFields).where(eq(schema.productFields.shopId, ctx.shop.id)).orderBy(asc(schema.productFields.sort)),
    getCategories(ctx.shop.id),
  ]);
  return (
    <>
      <PageHeader title="সেটিংস" sub={`ব্যবসার ধরন: ${businessType(ctx.shop.businessType).label}`} />
      <PageBody className="max-w-3xl space-y-6">
        <ShopForm shop={{ name: ctx.shop.name, phone: ctx.shop.phone, address: ctx.shop.address, settings: ctx.shop.settings }} />
        <FieldsForm fields={fields.map((f) => ({ id: f.id, label: f.label, type: f.type, searchable: f.searchable, showInList: f.showInList, active: f.active }))} />
        <CategoriesForm categories={cats.map((c) => ({ id: c.id, name: c.name }))} />
      </PageBody>
    </>
  );
}
