"use server";

import { t } from "@/lib/i18n";
import { can } from "@/lib/permissions";
import { revalidatePath } from "next/cache";
import { actionCtx, run } from "@/lib/auth";
import * as svc from "@/server/parties";

const actor = (c: Awaited<ReturnType<typeof actionCtx>>) => ({ shopId: c.shop.id, userId: c.user.id });

export async function createPartyAction(input: svc.PartyInput) {
  return run(async () => {
    const c = await actionCtx(input.type === "supplier" ? "purchase" : "editParties");
    const p = await svc.createParty(actor(c), input);
    revalidatePath("/parties");
    return { id: p.id, name: p.name, phone: p.phone, balance: p.balance, type: p.type };
  });
}

export async function updatePartyAction(id: string, input: Omit<svc.PartyInput, "opening">) {
  return run(async () => {
    const c = await actionCtx("editParties");
    await svc.updateParty(actor(c), id, input);
    revalidatePath(`/parties/${id}`);
  });
}

export async function recordPaymentAction(input: Parameters<typeof svc.recordPartyPayment>[1]) {
  return run(async () => {
    const c = await actionCtx("collectDue");
    const party = await svc.getParty(c.shop.id, input.partyId);
    // সাপ্লায়ারকে টাকা দেওয়া ম্যানেজার/মালিকের কাজ
    if (party?.type === "supplier") await actionCtx("purchase");
    const p = await svc.recordPartyPayment(actor(c), can(c.role, "viewCost") ? input : { ...input, date: undefined });
    revalidatePath("/dues");
    revalidatePath(`/parties/${input.partyId}`);
    return { receiptNo: p.receiptNo };
  });
}

export async function previewPartiesAction(rows: { type: svc.PartyImportRow["type"]; name: string; phone?: string | null }[]) {
  return run(async () => {
    const c = await actionCtx("purchase");
    return svc.previewPartyImport(c.shop.id, rows.slice(0, 20000).map((r) => ({ type: r.type, name: r.name, phone: r.phone })));
  });
}

export async function importPartiesAction(rows: svc.PartyImportRow[]) {
  return run(async () => {
    const c = await actionCtx("purchase"); // মালিক/ম্যানেজার
    if (rows.length > 5000) throw new Error(t("একবারে সর্বোচ্চ ৫০০০ সারি"));
    const r = await svc.importParties(actor(c), rows);
    revalidatePath("/parties");
    revalidatePath("/dues");
    return r;
  });
}

export async function setPromiseDateAction(partyId: string, date: string | null) {
  return run(async () => {
    const c = await actionCtx("collectDue");
    await svc.setPromiseDate(actor(c), partyId, date);
    revalidatePath("/dues");
    revalidatePath(`/parties/${partyId}`);
  });
}
