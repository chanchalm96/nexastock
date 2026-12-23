"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { run } from "@/lib/auth";
import { adminAccess, startAdminSession, stopAdminSession } from "@/lib/admin-auth";
import { clearLoginFails, loginBlocked, noteLoginFail } from "@/lib/login-limit";
import { checkAdminLogin, normalizeEmail, setupAdminPassword } from "@/server/admin";
import { recordSubscriptionPayment } from "@/server/users";
import { extendTrial, saveAdminNote, setShopSuspended } from "@/server/admin-stats";
import { ActionError } from "@/server/errors";

export type AdminFormState = { error?: string } | undefined;

export async function adminLoginAction(_: AdminFormState, form: FormData): Promise<AdminFormState> {
  const email = normalizeEmail(String(form.get("email") ?? ""));
  const password = String(form.get("password") ?? "");
  if (!email) return { error: "সঠিক ইমেইল দিন" };
  const key = `admin:${email}`;
  if (loginBlocked(key)) return { error: "অনেকবার ভুল হয়েছে। ১৫ মিনিট পরে আবার চেষ্টা করুন।" };
  const a = await checkAdminLogin(email, password);
  if (!a) {
    noteLoginFail(key);
    return { error: "ইমেইল বা পাসওয়ার্ড মিলছে না" };
  }
  clearLoginFails(key);
  await startAdminSession(a.id);
  redirect("/admin");
}

export async function adminSetupAction(_: AdminFormState, form: FormData): Promise<AdminFormState> {
  const email = normalizeEmail(String(form.get("email") ?? ""));
  if (!email) return { error: "সঠিক ইমেইল দিন" };
  const key = `admin-setup:${email}`;
  if (loginBlocked(key)) return { error: "অনেকবার চেষ্টা হয়েছে। ১৫ মিনিট পরে আবার চেষ্টা করুন।" };
  let id: string;
  try {
    id = await setupAdminPassword(email, String(form.get("password") ?? ""), String(form.get("again") ?? ""));
  } catch (e) {
    if (e instanceof ActionError) {
      noteLoginFail(key);
      return { error: e.message };
    }
    throw e;
  }
  clearLoginFails(key);
  await startAdminSession(id);
  redirect("/admin");
}

export async function adminLogoutAction() {
  await stopAdminSession();
  redirect("/admin/login");
}

export async function recordSubscriptionAction(input: { shopId: string; plan: string; months: number; amount: number; method?: string; reference?: string }) {
  return run(async () => {
    const who = await adminAccess();
    if (!who) throw new ActionError("অনুমতি নেই");
    await recordSubscriptionPayment({ userId: who.userId, adminId: who.adminId }, input);
    revalidatePath("/admin", "layout");
  });
}

async function mustAdmin() {
  const who = await adminAccess();
  if (!who) throw new ActionError("অনুমতি নেই");
  return who;
}

export async function extendTrialAction(shopId: string, days: number) {
  return run(async () => {
    await mustAdmin();
    await extendTrial(shopId, days);
    revalidatePath("/admin", "layout");
  });
}

export async function suspendShopAction(shopId: string, suspended: boolean) {
  return run(async () => {
    await mustAdmin();
    await setShopSuspended(shopId, suspended);
    revalidatePath("/admin", "layout");
  });
}

export async function adminNoteAction(shopId: string, note: string) {
  return run(async () => {
    await mustAdmin();
    await saveAdminNote(shopId, note);
    revalidatePath(`/admin/shops/${shopId}`);
  });
}
