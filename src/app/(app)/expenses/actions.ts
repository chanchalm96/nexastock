"use server";

import { revalidatePath } from "next/cache";
import { actionCtx, run } from "@/lib/auth";
import { addExpenseCategory, createExpense, voidExpense } from "@/server/expenses";
import { adjustCash, recordCashCount } from "@/server/cash";

export async function createExpenseAction(input: Parameters<typeof createExpense>[1]) {
  return run(async () => {
    const c = await actionCtx("expense");
    await createExpense({ shopId: c.shop.id, userId: c.user.id }, input);
    revalidatePath("/expenses");
  });
}

export async function addExpenseCategoryAction(name: string) {
  return run(async () => {
    const c = await actionCtx("expense");
    const cat = await addExpenseCategory({ shopId: c.shop.id, userId: c.user.id }, name);
    revalidatePath("/expenses");
    return { id: cat.id, name: cat.name };
  });
}

export async function adjustCashAction(input: Parameters<typeof adjustCash>[1]) {
  return run(async () => {
    const c = await actionCtx("reports");
    await adjustCash({ shopId: c.shop.id, userId: c.user.id }, input);
    revalidatePath("/cash");
  });
}

export async function cashCountAction(input: Parameters<typeof recordCashCount>[1]) {
  return run(async () => {
    const c = await actionCtx("reports");
    const r = await recordCashCount({ shopId: c.shop.id, userId: c.user.id }, input);
    revalidatePath("/cash");
    return { expected: r.expected, counted: r.counted, diff: r.diff, adjusted: r.adjusted };
  });
}

export async function voidExpenseAction(id: string) {
  return run(async () => {
    const c = await actionCtx("deleteRecords");
    await voidExpense({ shopId: c.shop.id, userId: c.user.id }, id);
    revalidatePath("/expenses");
  });
}
