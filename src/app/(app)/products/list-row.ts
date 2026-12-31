import type { ListRow } from "./product-list";

type P = {
  id: string; name: string; code: string | null; attributes: unknown; category: string | null;
  avgCost: number; purchasePrice: number; salePrice: number; stock: number | string;
  unit: string | null; isService: boolean; lowStock: number | string | null;
};

// তালিকার এক সারি (পাতা আর ফোনের নিচে টানলে আসা পরের সারি, দুই জায়গায় একই)
export function toListRow(p: P, showCost: boolean): ListRow {
  return {
    id: p.id,
    name: p.name,
    code: p.code,
    attributes: (p.attributes ?? {}) as Record<string, string>,
    category: p.category,
    cost: showCost ? p.avgCost || p.purchasePrice : null,
    salePrice: p.salePrice,
    stock: Number(p.stock),
    unit: p.unit,
    isService: p.isService,
    lowStock: p.lowStock === null ? null : Number(p.lowStock),
  };
}
