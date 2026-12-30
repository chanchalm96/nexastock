// Excel/CSV ইমপোর্টের কলাম মেলানো আর সারি বানানো। ওয়েবের ইমপোর্ট পাতা আর Android অ্যাপের ইমপোর্ট (সার্ভারে) একই নিয়ম চালায়।
import { BASE_COLUMNS, headerKey, type BaseColumn } from "./product-columns";
import { parseMoney, parseQty } from "./format";
import { isWalkIn } from "./import-sources";

// ---------- প্রোডাক্ট ----------
export type ProductTarget = BaseColumn | `attr:${string}` | "";
export type ProductRow = {
  name: string;
  code?: string | null;
  category?: string | null;
  unit?: string | null;
  purchasePrice?: number;
  salePrice?: number;
  stock?: number;
  lowStock?: number | null;
  wholesalePrice?: number | null;
  mrp?: number | null;
  attributes?: Record<string, string>;
};

export function autoMapProducts(header: string[], fields: { key: string; label: string }[]): ProductTarget[] {
  const used = new Set<ProductTarget>();
  return header.map((name): ProductTarget => {
    const k = headerKey(name);
    const base = BASE_COLUMNS.find((c) => c.aliases.includes(k) || headerKey(c.label) === k);
    const field = fields.find((f) => headerKey(f.label) === k || headerKey(f.key) === k);
    const t: ProductTarget = base ? base.id : field ? `attr:${field.key}` : "";
    if (!t || used.has(t)) return "";
    used.add(t);
    return t;
  });
}

export function productRows(data: unknown[][], map: ProductTarget[]): ProductRow[] {
  return data.map((r) => {
    const out: ProductRow = { name: "", attributes: {} };
    map.forEach((t, i) => {
      const raw = r[i];
      if (!t || raw === null || raw === undefined) return;
      const s = String(raw).trim();
      if (t.startsWith("attr:")) out.attributes![t.slice(5)] = s;
      else if (t === "purchasePrice" || t === "salePrice") out[t] = parseMoney(s);
      else if (t === "wholesalePrice" || t === "mrp") out[t] = s ? parseMoney(s) : null;
      else if (t === "stock") out.stock = parseQty(s);
      else if (t === "lowStock") out.lowStock = s ? parseQty(s) : null;
      else out[t as "name" | "code" | "category" | "unit"] = s;
    });
    return out;
  });
}

// ইমপোর্টের আগে সমস্যা দেখানো
export function productIssues(rows: ProductRow[], map: ProductTarget[]) {
  const named = rows.filter((r) => r.name?.trim());
  const codes = new Map<string, number>();
  const names = new Map<string, number>();
  for (const r of named) {
    const c = r.code?.trim();
    if (c) codes.set(c, (codes.get(c) ?? 0) + 1);
    else {
      const k = r.name!.trim().toLowerCase().replace(/\s+/g, " ");
      names.set(k, (names.get(k) ?? 0) + 1);
    }
  }
  const extra = (m: Map<string, number>) => [...m.values()].reduce((a, n) => a + (n > 1 ? n - 1 : 0), 0);
  return {
    noName: rows.length - named.length,
    zeroPrice: map.includes("salePrice") ? named.filter((r) => !r.salePrice).length : 0,
    noCode: named.filter((r) => !r.code?.trim()).length,
    dup: extra(codes) + extra(names),
  };
}

// ---------- কাস্টমার/সাপ্লায়ার ----------
export type PartyCol = "name" | "type" | "phone" | "email" | "category" | "address" | "amount" | "side" | "";
export type PartyRow = {
  type: "customer" | "supplier";
  name: string;
  phone?: string | null;
  address?: string | null;
  email?: string | null;
  category?: string | null;
  amount?: number;
  side?: "receivable" | "payable" | null;
};
export const PARTY_COLS: { id: PartyCol; label: string; aliases: string[] }[] = [
  { id: "name", label: "নাম", aliases: ["name", "party", "party name", "customer", "customer name", "supplier name", "নাম"] },
  { id: "type", label: "ধরন (কাস্টমার/সাপ্লায়ার)", aliases: ["type", "party type", "ধরন", "পার্টির ধরন"] },
  { id: "phone", label: "ফোন", aliases: ["phone", "mobile", "phone number", "mobile number", "contact", "ফোন", "মোবাইল"] },
  { id: "email", label: "ইমেইল", aliases: ["email", "e-mail", "email address", "mail", "ইমেইল"] },
  { id: "category", label: "ক্যাটাগরি", aliases: ["category", "group", "customer group", "customer category", "ক্যাটাগরি", "গ্রুপ"] },
  { id: "address", label: "ঠিকানা", aliases: ["address", "ঠিকানা"] },
  { id: "amount", label: "আগের বাকি (টাকা)", aliases: ["balance", "due", "amount", "opening balance", "initial balance", "previous due", "বাকি", "ব্যালান্স", "আগের বাকি"] },
  { id: "side", label: "পাওনা না দেনা", aliases: ["due type", "balance type", "type of balance", "পাওনা/দেনা"] },
];

export function readPartyType(s: string): "customer" | "supplier" | null {
  const k = s.toLowerCase();
  if (k.includes("supplier") || k.includes("সাপ্লায়ার") || k.includes("vendor")) return "supplier";
  if (k.includes("customer") || k.includes("কাস্টমার") || k.includes("ক্রেতা")) return "customer";
  return null;
}
export function readSide(s: string): "receivable" | "payable" | null {
  const k = s.toLowerCase();
  if (k.includes("receiv") || k.includes("পাওনা")) return "receivable";
  if (k.includes("payab") || k.includes("দেনা")) return "payable";
  return null;
}

export function autoMapParties(header: string[]): PartyCol[] {
  const used = new Set<PartyCol>();
  return header.map((name) => {
    const c = PARTY_COLS.find((x) => x.aliases.includes(headerKey(name)));
    if (!c || used.has(c.id)) return "";
    used.add(c.id);
    return c.id;
  });
}

export function partyRows(data: unknown[][], map: PartyCol[], defType: "customer" | "supplier"): PartyRow[] {
  return data.map((r) => {
    const get = (c: PartyCol) => {
      const i = map.indexOf(c);
      return i >= 0 && r[i] !== null && r[i] !== undefined ? String(r[i]).trim() : "";
    };
    let amount = parseMoney(get("amount"));
    let side = readSide(get("side"));
    const type = readPartyType(get("type")) ?? defType;
    if (amount < 0) {
      amount = -amount;
      side = side ?? (type === "customer" ? "payable" : "receivable");
    }
    return { type, name: get("name"), phone: get("phone") || null, email: get("email") || null, category: get("category") || null, address: get("address") || null, amount, side };
  });
}

export function partyIssues(rows: PartyRow[]) {
  const named = rows.filter((r) => r.name);
  const walkIn = named.filter((r) => isWalkIn(r.name)).length;
  const seen = new Set<string>();
  let dup = 0;
  for (const r of named) {
    if (isWalkIn(r.name)) continue;
    const k = `${r.type}:${r.phone ? String(r.phone).replace(/\D/g, "").slice(-10) : r.name.toLowerCase().replace(/\s+/g, " ")}`;
    if (seen.has(k)) dup++;
    else seen.add(k);
  }
  return {
    noName: rows.length - named.length,
    walkIn,
    dup,
    customers: named.filter((r) => r.type === "customer" && !isWalkIn(r.name)).length,
    suppliers: named.filter((r) => r.type === "supplier" && !isWalkIn(r.name)).length,
    withDue: named.filter((r) => (r.amount ?? 0) > 0 && !isWalkIn(r.name)).length,
  };
}
