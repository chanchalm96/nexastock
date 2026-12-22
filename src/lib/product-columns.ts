// Excel ইমপোর্ট/এক্সপোর্টের কলাম। হেডার বাংলা বা ইংরেজি যেকোনোটা হলেই চিনে নেয়।
export type BaseColumn = "name" | "code" | "category" | "unit" | "purchasePrice" | "salePrice" | "stock" | "lowStock";

export const BASE_COLUMNS: { id: BaseColumn; label: string; aliases: string[] }[] = [
  { id: "name", label: "নাম", aliases: ["name", "product", "product name", "item", "item name", "title", "প্রোডাক্ট", "পণ্য", "পণ্যের নাম", "প্রোডাক্টের নাম"] },
  { id: "code", label: "কোড", aliases: ["code", "sku", "item code", "product code", "barcode", "কোড"] },
  { id: "category", label: "ক্যাটাগরি", aliases: ["category", "categories", "ক্যাটাগরি", "ধরন"] },
  { id: "unit", label: "ইউনিট", aliases: ["unit", "ইউনিট", "একক"] },
  { id: "purchasePrice", label: "কেনা দাম", aliases: ["purchase price", "cost", "cost price", "buy price", "কেনা দাম", "ক্রয় মূল্য"] },
  { id: "salePrice", label: "বিক্রি দাম", aliases: ["sale price", "sales price", "price", "selling price", "regular price", "mrp", "বিক্রি দাম", "বিক্রয় মূল্য", "দাম"] },
  { id: "stock", label: "স্টক", aliases: ["stock", "qty", "quantity", "opening stock", "initial stock", "স্টক", "পরিমাণ"] },
  { id: "lowStock", label: "কম স্টকের সীমা", aliases: ["low stock", "min stock", "alert quantity", "কম স্টকের সীমা"] },
];

export function headerKey(s: unknown): string {
  return String(s ?? "").toLowerCase().replace(/[_\-]+/g, " ").replace(/\s+/g, " ").trim();
}
