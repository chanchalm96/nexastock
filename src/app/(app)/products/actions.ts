"use server";

import { t } from "@/lib/i18n";
import { setProductImage } from "@/server/product-images";
import { revalidatePath } from "next/cache";
import { actionCtx, run } from "@/lib/auth";
import * as svc from "@/server/products";
import * as bulk from "@/server/products-bulk";
import type { ImportRow, ProductInput } from "@/server/products";

const actor = (c: Awaited<ReturnType<typeof actionCtx>>) => ({ shopId: c.shop.id, userId: c.user.id });

export async function saveProduct(id: string | null, input: ProductInput) {
  return run(async () => {
    const c = await actionCtx("editProducts");
    const p = id ? await svc.updateProduct(actor(c), id, input) : await svc.createProduct(actor(c), input);
    revalidatePath("/products");
    return { id: p.id };
  });
}

export async function adjustStockAction(id: string, newStock: number, note: string) {
  return run(async () => {
    const c = await actionCtx("editProducts");
    await svc.adjustStock(actor(c), id, newStock, note);
    revalidatePath(`/products/${id}`);
    revalidatePath("/products");
  });
}

export async function setActiveAction(id: string, active: boolean) {
  return run(async () => {
    const c = await actionCtx("editProducts");
    await svc.setProductActive(actor(c), id, active);
    revalidatePath("/products");
  });
}

export async function previewImportAction(rows: { name?: string; code?: string | null }[]) {
  return run(async () => {
    const c = await actionCtx("editProducts");
    return svc.previewProductImport(c.shop.id, rows.slice(0, 20000).map((r) => ({ name: r.name, code: r.code })));
  });
}

export async function importAction(rows: ImportRow[]) {
  return run(async () => {
    const c = await actionCtx("editProducts");
    if (rows.length > 5000) throw new Error(t("একবারে সর্বোচ্চ ৫০০০ সারি"));
    const r = await svc.importProducts(actor(c), rows);
    revalidatePath("/products");
    return r;
  });
}

export async function addCategoryAction(name: string) {
  return run(async () => {
    const c = await actionCtx("editProducts");
    const cat = await svc.addCategory(actor(c), name);
    revalidatePath("/settings");
    return { id: cat.id, name: cat.name };
  });
}

// বিক্রি/কেনার পাতা থেকে তাড়াতাড়ি নতুন প্রোডাক্ট (পাতা না ছেড়ে)
export async function quickCreateProduct(input: ProductInput, image?: string | null) {
  return run(async () => {
    const c = await actionCtx("editProducts");
    const p = await svc.createProduct(actor(c), input);
    if (image) await setProductImage(actor(c), p.id, image);
    revalidatePath("/products");
    return {
      id: p.id,
      name: p.name,
      code: p.code,
      unit: p.unit,
      salePrice: p.salePrice,
      wholesalePrice: p.wholesalePrice,
      mrp: p.mrp,
      discount: p.discount,
      discountPct: p.discountPct,
      active: p.active,
      purchasePrice: p.purchasePrice,
      stock: p.stock,
      isService: p.isService,
      info: "",
    };
  });
}

export async function setProductImageAction(id: string, data: string | null) {
  return run(async () => {
    const c = await actionCtx("editProducts");
    await setProductImage(actor(c), id, data);
    revalidatePath(`/products/${id}`);
  });
}

// নতুন প্রোডাক্টের ছোট ফর্মের জন্য ক্যাটাগরি আর বাড়তি ঘর
export async function quickProductSetup() {
  return run(async () => {
    const c = await actionCtx("editProducts");
    const [fields, categories] = await Promise.all([svc.getFields(c.shop.id), svc.getCategories(c.shop.id)]);
    return {
      fields: fields.map((f) => ({ key: f.key, label: f.label, type: f.type, options: f.options })),
      categories: categories.map((x) => ({ id: x.id, name: x.name })),
    };
  });
}

// ---------- একসাথে বাছা মালের কাজ (শুধু মালিক) ----------
const bulkDone = () => {
  revalidatePath("/products");
};

export async function bulkCategoryAction(ids: string[], categoryId: string | null) {
  return run(async () => {
    const c = await actionCtx("deleteRecords");
    const r = await bulk.bulkSetCategory(actor(c), ids, categoryId);
    bulkDone();
    return r;
  });
}

export async function bulkFieldAction(ids: string[], key: string, value: string) {
  return run(async () => {
    const c = await actionCtx("deleteRecords");
    const r = await bulk.bulkSetField(actor(c), ids, key, value);
    bulkDone();
    return r;
  });
}

export async function bulkPricePreviewAction(ids: string[], change: bulk.PriceChange) {
  return run(async () => {
    const c = await actionCtx("deleteRecords", { write: false });
    return bulk.previewBulkPrice(c.shop.id, ids, change);
  });
}

export async function bulkPriceAction(ids: string[], change: bulk.PriceChange) {
  return run(async () => {
    const c = await actionCtx("deleteRecords");
    const r = await bulk.bulkPrice(actor(c), ids, change);
    bulkDone();
    return r;
  });
}

export async function bulkActiveAction(ids: string[], active: boolean) {
  return run(async () => {
    const c = await actionCtx("deleteRecords");
    const r = await bulk.bulkActive(actor(c), ids, active);
    bulkDone();
    return r;
  });
}

export async function bulkDeleteAction(ids: string[]) {
  return run(async () => {
    const c = await actionCtx("deleteRecords");
    const r = await bulk.bulkDelete(actor(c), ids);
    bulkDone();
    return r;
  });
}
