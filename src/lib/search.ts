import { sql, type SQL, type AnyColumn } from "drizzle-orm";
import { normalizeDigits } from "./format";

// সার্চের লেখা ছোট হাতের, বাংলা অঙ্ক ইংরেজিতে, বাড়তি ফাঁকা বাদ
export function norm(s: string): string {
  return normalizeDigits(s).toLowerCase().replace(/\s+/g, " ").trim();
}

export function productSearchText(p: {
  name: string;
  code?: string | null;
  category?: string | null;
  attributes?: Record<string, string>;
  searchableKeys?: string[];
}): string {
  const attrs = Object.entries(p.attributes ?? {})
    .filter(([k]) => !p.searchableKeys || p.searchableKeys.includes(k))
    .map(([, v]) => v);
  // কোড/পার্টস নম্বরের ড্যাশ-স্পেস ছাড়া রূপও রাখি, যাতে "13101-kwp" আর "13101kwp" দুটোতেই পাওয়া যায়
  const extra = [p.code, ...attrs]
    .filter(Boolean)
    .map((v) => String(v).replace(/[\s\-./]/g, ""));
  return norm([p.name, p.code, p.category, ...attrs, ...extra].filter(Boolean).join(" | "));
}

export function partySearchText(p: { name: string; phone?: string | null; address?: string | null }): string {
  return norm([p.name, p.phone, p.address].filter(Boolean).join(" | "));
}

// প্রতিটা শব্দ যেন কোথাও না কোথাও থাকে (যেকোনো ক্রমে)
export function searchWhere(col: AnyColumn, q: string): SQL | undefined {
  const words = norm(q).split(" ").filter(Boolean).slice(0, 6);
  if (!words.length) return undefined;
  const parts = words.map((w) => {
    const like = `%${w.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    const compact = w.replace(/[\-./]/g, "");
    const likeCompact = `%${compact.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    return compact && compact !== w ? sql`(${col} ilike ${like} or ${col} ilike ${likeCompact})` : sql`${col} ilike ${like}`;
  });
  return sql.join(parts, sql` and `);
}
