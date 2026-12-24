// বিলের হিসাব। ক্লায়েন্ট (স্ক্রিনে দেখানো) আর সার্ভার (সেভ) একই ফাংশন ব্যবহার করে।
export type SaleTotals = { subtotal: number; total: number; paid: number; due: number; change: number };

export function lineTotal(i: { qty: number; price: number; discount?: number }) {
  return Math.max(0, Math.round(i.qty * i.price) - Math.max(0, Math.round(i.discount ?? 0)));
}

export function computeSale(input: {
  items: { qty: number; price: number; discount?: number }[];
  discount?: number;
  deliveryFee?: number;
  payments: { amount: number }[];
}): SaleTotals {
  const subtotal = input.items.reduce((s, i) => s + lineTotal(i), 0);
  const total = Math.max(0, subtotal - Math.max(0, Math.round(input.discount ?? 0)) + Math.max(0, Math.round(input.deliveryFee ?? 0)));
  const given = input.payments.reduce((s, p) => s + Math.max(0, Math.round(p.amount || 0)), 0);
  const paid = Math.min(given, total);
  return { subtotal, total, paid, due: total - paid, change: given - paid };
}
