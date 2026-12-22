"use server";

import { revalidatePath } from "next/cache";
import { ActionError, actionCtx, getCtx, run } from "@/lib/auth";
import { addMember, changeOwnPassword, recordSubscriptionPayment, resetMemberPassword, updateMember } from "@/server/users";
import type { Role } from "@/db/schema";
import { createRecoveryCode } from "@/server/recovery";

const actor = (c: Awaited<ReturnType<typeof actionCtx>>) => ({ shopId: c.shop.id, userId: c.user.id });

export async function addMemberAction(input: { name: string; phone: string; password: string; role: Role }) {
  return run(async () => {
    const c = await actionCtx("users");
    const r = await addMember(actor(c), input);
    revalidatePath("/users");
    return { existing: r.existing };
  });
}

export async function updateMemberAction(userId: string, input: { role?: Role; active?: boolean }) {
  return run(async () => {
    const c = await actionCtx("users", { write: false });
    await updateMember(actor(c), userId, input);
    revalidatePath("/users");
  });
}

export async function resetPasswordAction(userId: string, password: string) {
  return run(async () => {
    const c = await actionCtx("users", { write: false });
    await resetMemberPassword(actor(c), userId, password);
  });
}

export async function changePasswordAction(current: string, next: string) {
  return run(async () => {
    const c = await getCtx();
    if (!c) throw new ActionError("আবার লগইন করুন");
    await changeOwnPassword(c.user.id, current, next, c.sessionId);
  });
}

export async function recordSubscriptionAction(input: { shopId: string; plan: string; months: number; amount: number; method?: string; reference?: string }) {
  return run(async () => {
    const c = await getCtx();
    if (!c?.isSuperAdmin) throw new ActionError("অনুমতি নেই");
    await recordSubscriptionPayment(c.user.id, input);
    revalidatePath("/admin");
  });
}

// নতুন রিকভারি কোড (বর্তমান পাসওয়ার্ড লাগে); কোড শুধু এই উত্তরে একবার আসে
export async function createRecoveryCodeAction(password: string) {
  return run(async () => {
    const c = await getCtx();
    if (!c) throw new ActionError("আবার লগইন করুন");
    const code = await createRecoveryCode(c.user.id, password);
    revalidatePath("/account");
    revalidatePath("/");
    return code;
  });
}
