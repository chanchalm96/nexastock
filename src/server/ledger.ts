import { and, eq, sql } from "drizzle-orm";
import { schema, type Tx } from "@/db";
import type { CashKind, LedgerKind } from "@/db/schema";
import type { Actor } from "./types";

// পার্টির খাতায় লেখা আর ব্যালান্স বদলানো একসাথে। amount: + পাওনা বাড়ে, - কমে
export async function postLedger(
  tx: Tx,
  actor: Actor,
  e: { partyId: string; date: string; kind: LedgerKind; amount: number; refId?: string; note?: string },
) {
  if (!e.amount) return;
  await tx.insert(schema.partyLedger).values({
    shopId: actor.shopId,
    partyId: e.partyId,
    date: e.date,
    kind: e.kind,
    amount: e.amount,
    refId: e.refId ?? null,
    note: e.note ?? null,
  });
  await tx
    .update(schema.parties)
    .set({ balance: sql`${schema.parties.balance} + ${e.amount}` })
    .where(and(eq(schema.parties.id, e.partyId), eq(schema.parties.shopId, actor.shopId)));
}

export async function postCash(
  tx: Tx,
  actor: Actor,
  e: { date: string; method: string; direction: "in" | "out"; amount: number; kind: CashKind; refId?: string; partyId?: string | null; note?: string },
) {
  if (!e.amount) return;
  await tx.insert(schema.cashEntries).values({
    shopId: actor.shopId,
    date: e.date,
    method: e.method || "cash",
    direction: e.direction,
    amount: e.amount,
    kind: e.kind,
    refId: e.refId ?? null,
    partyId: e.partyId ?? null,
    note: e.note ?? null,
    createdBy: actor.userId,
  });
}

export const isUuid = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
export const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
