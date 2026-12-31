// প্রোডাক্টের তালিকা স্টক অনুযায়ী সাজানো (সার্ভার আর ব্রাউজার দুই জায়গায় একই নিয়ম)

export type StockSort = "stock_asc" | "stock_desc";
export const parseStockSort = (v?: string | null): StockSort | undefined =>
  v === "stock_asc" || v === "stock_desc" ? v : undefined;

/** সার্চের ফলাফল স্টক দিয়ে সাজানো; সমান স্টকে আগের ক্রম (মিলের ক্রম) থাকে */
export function sortByStock<T extends { stock: number; isService: boolean }>(list: T[], sort?: StockSort): T[] {
  if (!sort) return list;
  const dir = sort === "stock_asc" ? 1 : -1;
  return list
    .map((r, i) => ({ r, i }))
    .sort((a, b) =>
      Number(a.r.isService) - Number(b.r.isService) ||
      (a.r.isService ? 0 : (a.r.stock - b.r.stock) * dir) ||
      a.i - b.i)
    .map((x) => x.r);
}
