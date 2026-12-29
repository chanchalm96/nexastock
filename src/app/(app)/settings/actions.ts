"use server";

import { setQr } from "@/server/qr";

import { revalidatePath } from "next/cache";
import { actionCtx, run } from "@/lib/auth";
import * as products from "@/server/products";
import { updateShop } from "@/server/settings";
import { setLogo, setLogoCrop } from "@/server/logo";
import type { ShopSettings } from "@/db/schema";

async function actor() {
  const c = await actionCtx("settings", { write: false });
  return { shopId: c.shop.id, userId: c.user.id };
}

export async function saveShopAction(input: { name: string; phone?: string; address?: string; settings: ShopSettings }) {
  return run(async () => {
    const c = await actionCtx("settings", { write: false });
    // কেনা দামের চেয়ে কমে বিক্রির অনুমতি শুধু মালিক বদলাতে পারে
    const settings = { ...input.settings };
    if (c.role !== "owner") {
      delete settings.allowBelowCost;
      delete settings.staffSeeCost;
      delete settings.blockNoStock;
    }
    await updateShop({ shopId: c.shop.id, userId: c.user.id }, { ...input, settings });
    revalidatePath("/", "layout");
  });
}

export async function addFieldAction(input: { label: string; type: "text" | "number" | "date" | "select"; searchable: boolean; options?: string[] }) {
  return run(async () => {
    await products.addField(await actor(), input);
    revalidatePath("/settings");
  });
}

export async function updateFieldAction(id: string, input: { label?: string; searchable?: boolean; showInList?: boolean; active?: boolean }) {
  return run(async () => {
    await products.updateField(await actor(), id, input);
    revalidatePath("/settings");
  });
}

export async function addCategoryAction(name: string) {
  return run(async () => {
    await products.addCategory(await actor(), name);
    revalidatePath("/settings");
  });
}

export async function deleteCategoryAction(id: string) {
  return run(async () => {
    await products.deleteCategory(await actor(), id);
    revalidatePath("/settings");
  });
}

export async function saveLogoAction(data: string | null) {
  return run(async () => {
    await setLogo(await actor(), data);
    revalidatePath("/", "layout");
  });
}

export async function saveLogoCropAction(crop: { x: number; y: number; w: number; h: number } | null) {
  return run(async () => {
    await setLogoCrop(await actor(), crop);
    revalidatePath("/", "layout");
  });
}

export async function saveQrAction(data: string | null, label?: string | null) {
  return run(async () => {
    await setQr(await actor(), data, label);
    revalidatePath("/settings");
  });
}
