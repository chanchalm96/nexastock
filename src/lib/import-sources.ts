import { headerKey } from "./product-columns";

// কোন সফটওয়্যারের ফাইল, হেডার দেখে চেনা। চিনলে শুধু নাম দেখানো হয়; কলাম মেলানো সবসময় হেডার দিয়েই।
export type ImportSource = "hishabpati" | "loyverse" | "square" | "nexastock";

const SIGNS: { id: ImportSource; label: string; products?: string[]; parties?: string[] }[] = [
  { id: "hishabpati", label: "HishabPati", products: ["name", "code", "purchase price", "sales price", "stock"], parties: ["name", "party type", "phone", "initial balance"] },
  { id: "loyverse", label: "Loyverse", products: ["handle", "sku", "name", "price", "in stock"] },
  { id: "square", label: "Square", products: ["token", "item name", "variation name", "sku", "price"] },
  { id: "nexastock", label: "NexaStock", products: ["নাম", "কোড", "বিক্রি দাম"], parties: ["নাম", "ধরন", "পাওনা/দেনা"] },
];

export function detectSource(headers: string[], kind: "products" | "parties"): string | null {
  const keys = new Set(headers.map(headerKey));
  for (const s of SIGNS) {
    const need = kind === "products" ? s.products : s.parties;
    if (need && need.every((k) => keys.has(k))) return s.label;
  }
  return null;
}

// "Cash Sale" বা "Walk-in customer" এর মতো সাধারণ খাতা, আসল পার্টি নয়
export function isWalkIn(name: string): boolean {
  const k = name.toLowerCase().replace(/[^a-z\u0980-\u09ff]+/g, " ").trim();
  return ["cash sale", "cash sales", "cash customer", "walk in customer", "walk in", "walkin customer", "general customer", "নগদ বিক্রি", "নগদ কাস্টমার", "সাধারণ কাস্টমার"].includes(k);
}
