import { t } from "@/lib/i18n";
import { and, asc, desc, eq, gt, lt, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { normalizePhone, tk, todayDhaka } from "@/lib/format";
import { partySearchText, searchWhere } from "@/lib/search";
import { nextNumber } from "@/lib/counters";
import { ActionError, onceMoreIfClash } from "./errors";
import { isDate, postCash, postLedger, entryDate } from "./ledger";
import type { Actor } from "./types";
import { partyCategoryDefaults } from "@/lib/business-types";

const T = schema.parties;
export type PartyType = "customer" | "supplier";

export type PartyInput = {
  type: PartyType;
  name: string;
  phone?: string | null;
  address?: string | null;
  email?: string | null;
  category?: string | null;
  // শুরুর বাকি: কাস্টমারের কাছে পাওনা, বা সাপ্লায়ারকে দেনা (সবসময় ধনাত্মক লিখতে হয়)
  opening?: number;
};

function clean(input: PartyInput) {
  const name = input.name?.trim();
  if (!name) throw new ActionError(t("নাম লিখুন"));
  if (input.type !== "customer" && input.type !== "supplier") throw new ActionError(t("কাস্টমার না সাপ্লায়ার বেছে নিন"));
  let phone: string | null = null;
  if (input.phone?.trim()) {
    phone = normalizePhone(input.phone);
    if (!phone) throw new ActionError(t("মোবাইল নম্বর ঠিক নেই (০১ দিয়ে শুরু, ১১ অঙ্ক)"));
  }
  const email = cleanEmail(input.email);
  return { name, phone, address: input.address?.trim() || null, email, category: cleanCategory(input.category) };
}

function cleanEmail(v: string | null | undefined): string | null {
  const e = v?.trim().toLowerCase();
  if (!e) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 200) throw new ActionError(t("ইমেইল ঠিক নেই"));
  return e;
}

function cleanCategory(v: string | null | undefined): string | null {
  const c = v?.trim().replace(/\s+/g, " ");
  return c ? c.slice(0, 40) : null;
}

// দোকানে ব্যবহার হওয়া ক্যাটাগরিগুলো (ফিল্টার আর পরামর্শের জন্য)
export async function partyCategories(shopId: string, type?: PartyType) {
  const conds = [eq(T.shopId, shopId), eq(T.active, true), sql`${T.category} is not null`];
  if (type) conds.push(eq(T.type, type));
  const rows = await db.selectDistinct({ c: T.category }).from(T).where(and(...conds)).orderBy(asc(T.category));
  return rows.map((r) => r.c!).filter(Boolean);
}

export async function createParty(actor: Actor, input: PartyInput) {
  const c = clean(input);
  return db.transaction(async (tx) => {
    if (c.phone) {
      const [dup] = await tx
        .select({ name: T.name })
        .from(T)
        .where(and(eq(T.shopId, actor.shopId), eq(T.type, input.type), eq(T.phone, c.phone)));
      if (dup) throw new ActionError(t("এই নম্বরে আগেই \"{0}\" আছে", dup.name));
    }
    const [p] = await tx
      .insert(T)
      .values({ shopId: actor.shopId, type: input.type, ...c, searchText: partySearchText(c) })
      .returning();
    const opening = Math.max(0, input.opening ?? 0);
    if (opening) {
      await postLedger(tx, actor, {
        partyId: p.id,
        date: todayDhaka(),
        kind: "opening",
        amount: input.type === "customer" ? opening : -opening,
        note: "আগের বাকি",
      });
      p.balance = input.type === "customer" ? opening : -opening;
    }
    return p;
  });
}

export async function updateParty(actor: Actor, id: string, input: Omit<PartyInput, "opening">) {
  const c = clean(input);
  const [p] = await db
    .update(T)
    .set({ ...c, searchText: partySearchText(c) })
    .where(and(eq(T.id, id), eq(T.shopId, actor.shopId)))
    .returning();
  if (!p) throw new ActionError(t("পাওয়া যায়নি"));
  return p;
}

export async function getParty(shopId: string, id: string) {
  const [p] = await db.select().from(T).where(and(eq(T.id, id), eq(T.shopId, shopId)));
  return p ?? null;
}

export async function listParties(
  shopId: string,
  o: { q?: string; type?: PartyType; category?: string; balance?: "receivable" | "payable" | "any"; limit?: number; offset?: number } = {},
) {
  const conds = [eq(T.shopId, shopId), eq(T.active, true)];
  if (o.type) conds.push(eq(T.type, o.type));
  if (o.category) conds.push(eq(T.category, o.category));
  if (o.balance === "receivable") conds.push(gt(T.balance, 0));
  if (o.balance === "payable") conds.push(lt(T.balance, 0));
  if (o.balance === "any") conds.push(ne(T.balance, 0));
  const s = o.q ? searchWhere(T.searchText, o.q) : undefined;
  if (s) conds.push(s);
  const where = and(...conds);
  const rows = await db
    .select()
    .from(T)
    .where(where)
    .orderBy(...(o.balance ? [desc(sql`abs(${T.balance})`)] : []), asc(T.name))
    .limit(o.limit ?? 50)
    .offset(o.offset ?? 0);
  const [agg] = await db
    .select({
      count: sql<number>`count(*)::int`,
      receivable: sql<number>`coalesce(sum(${T.balance}) filter (where ${T.balance} > 0), 0)::float8`,
      payable: sql<number>`coalesce(-sum(${T.balance}) filter (where ${T.balance} < 0), 0)::float8`,
    })
    .from(T)
    .where(where);
  return { rows, ...agg };
}

// পার্টির খাতা, চলমান ব্যালান্সসহ (পুরোনো থেকে নতুন)
export async function partyStatement(shopId: string, partyId: string) {
  const rows = await db
    .select()
    .from(schema.partyLedger)
    .where(and(eq(schema.partyLedger.shopId, shopId), eq(schema.partyLedger.partyId, partyId)))
    .orderBy(asc(schema.partyLedger.date), asc(schema.partyLedger.createdAt));
  let bal = 0;
  return rows.map((r) => {
    bal += r.amount;
    return { ...r, balance: bal };
  });
}

// কাস্টমারের কাছ থেকে বাকি আদায় (in) বা সাপ্লায়ারকে বাকি শোধ (out)
export async function recordPartyPayment(
  actor: Actor,
  input: { clientKey: string; partyId: string; amount: number; discount?: number; method?: string; date?: string; note?: string },
) {
  const amount = Math.round(input.amount);
  const discount = Math.max(0, Math.round(input.discount ?? 0));
  if (amount < 0 || amount + discount <= 0) throw new ActionError(t("টাকার অংক লিখুন"));
  const date = entryDate(input.date);
  return onceMoreIfClash(() => db.transaction(async (tx) => {
    const [dup] = await tx
      .select()
      .from(schema.partyPayments)
      .where(and(eq(schema.partyPayments.shopId, actor.shopId), eq(schema.partyPayments.clientKey, input.clientKey)));
    if (dup) return dup;
    const [party] = await tx
      .select()
      .from(T)
      .where(and(eq(T.id, input.partyId), eq(T.shopId, actor.shopId)))
      .for("update");
    if (!party) throw new ActionError(t("পার্টি পাওয়া যায়নি"));
    const direction = party.type === "customer" ? "in" : "out";
    const receiptNo = await nextNumber(tx, actor.shopId, "receipt");
    const [pay] = await tx
      .insert(schema.partyPayments)
      .values({
        shopId: actor.shopId,
        receiptNo,
        date,
        partyId: party.id,
        direction,
        amount,
        discount,
        method: input.method || "cash",
        note: input.note?.trim() || null,
        clientKey: input.clientKey,
        createdBy: actor.userId,
      })
      .returning();
    const effect = amount + discount;
    await postLedger(tx, actor, {
      partyId: party.id,
      date,
      kind: direction === "in" ? "collection" : "supplier_payment",
      amount: direction === "in" ? -effect : effect,
      refId: pay.id,
      note: discount ? `ছাড় ${tk(discount)}` : undefined,
    });
    await postCash(tx, actor, {
      date,
      method: pay.method,
      direction,
      amount,
      kind: direction === "in" ? "collection" : "supplier_payment",
      refId: pay.id,
      partyId: party.id,
    });
    return pay;
  }));
}

export async function listPartyPayments(shopId: string, o: { partyId?: string; from?: string; to?: string; limit?: number } = {}) {
  const P = schema.partyPayments;
  const conds = [eq(P.shopId, shopId)];
  if (o.partyId) conds.push(eq(P.partyId, o.partyId));
  if (o.from) conds.push(sql`${P.date} >= ${o.from}`);
  if (o.to) conds.push(sql`${P.date} <= ${o.to}`);
  return db
    .select({ pay: P, party: T.name, partyType: T.type })
    .from(P)
    .innerJoin(T, eq(T.id, P.partyId))
    .where(and(...conds))
    .orderBy(desc(P.date), desc(P.createdAt))
    .limit(o.limit ?? 100);
}

// ---------- Excel থেকে কাস্টমার/সাপ্লায়ার ----------

export type PartyImportRow = {
  type: PartyType;
  name: string;
  phone?: string | null;
  address?: string | null;
  email?: string | null;
  category?: string | null;
  // আগের বাকি, সবসময় ধনাত্মক; side বলে কোন দিকে
  amount?: number;
  side?: "receivable" | "payable" | null;
};

// নাম না থাকলে বাদ; একই ধরনে একই ফোন আগে থাকলে বাদ (ব্যালান্স বদলায় না)
export async function importParties(actor: Actor, rows: PartyImportRow[]) {
  const result = { created: 0, skipped: 0, errors: [] as string[] };
  const today = todayDhaka();
  await db.transaction(async (tx) => {
    const existing = await tx
      .select({ type: T.type, phone: T.phone })
      .from(T)
      .where(and(eq(T.shopId, actor.shopId), sql`${T.phone} is not null`));
    const seen = new Set(existing.map((e) => `${e.type}:${e.phone}`));
    for (const [i, r] of rows.entries()) {
      const name = r.name?.trim();
      if (!name || (r.type !== "customer" && r.type !== "supplier")) {
        result.skipped++;
        continue;
      }
      let phone: string | null = null;
      if (r.phone?.toString().trim()) {
        phone = normalizePhone(String(r.phone));
        if (!phone) result.errors.push(`সারি ${i + 2}: "${name}"-এর ফোন নম্বর ঠিক নেই, ফোন ছাড়াই যোগ হয়েছে`);
      }
      if (phone && seen.has(`${r.type}:${phone}`)) {
        result.errors.push(`সারি ${i + 2}: "${name}" (${phone}) আগেই আছে, বাদ`);
        result.skipped++;
        continue;
      }
      if (phone) seen.add(`${r.type}:${phone}`);
      const address = r.address?.toString().trim() || null;
      let email: string | null = null;
      try {
        email = cleanEmail(r.email?.toString());
      } catch {
        result.errors.push(`সারি ${i + 2}: "${name}"-এর ইমেইল ঠিক নেই, ইমেইল ছাড়াই যোগ হয়েছে`);
      }
      const category = cleanCategory(r.category?.toString());
      const [p] = await tx
        .insert(T)
        .values({ shopId: actor.shopId, type: r.type, name, phone, address, email, category, searchText: partySearchText({ name, phone, address, email, category }) })
        .returning({ id: T.id });
      const amount = Math.max(0, Math.round(r.amount ?? 0));
      if (amount) {
        const side = r.side ?? (r.type === "customer" ? "receivable" : "payable");
        await postLedger(tx, actor, {
          partyId: p.id,
          date: today,
          kind: "opening",
          amount: side === "receivable" ? amount : -amount,
          note: "আগের বাকি (Excel)",
        });
      }
      result.created++;
    }
  });
  return result;
}

// ফর্মের পরামর্শ: দোকানের ধরন অনুযায়ী ডিফল্ট আর দোকানে আগে লেখা ক্যাটাগরি
export async function partyCategorySuggestions(shopId: string, businessTypeId: string) {
  const used = await partyCategories(shopId);
  return [...new Set([...partyCategoryDefaults(businessTypeId).map((c) => t(c)), ...used])];
}
