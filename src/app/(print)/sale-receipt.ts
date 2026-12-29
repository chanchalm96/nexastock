import { t } from "@/lib/i18n";
import { methodLabel } from "@/lib/business-types";
import type { getSale } from "@/server/sales";
import type { ReceiptData, PrintSize } from "./receipt";

type SaleFull = NonNullable<Awaited<ReturnType<typeof getSale>>>;

// বিক্রির রসিদের তথ্য: প্রিন্টের পাতা আর গ্রাহকের লিংকের পাতা একই জিনিস দেখায়
export function saleReceiptData(shop: ReceiptData["shop"], s: SaleFull, logo: string | null, size: PrintSize, qr?: ReceiptData["qr"]): ReceiptData {
  const sale = s.sale;
  const rows: ReceiptData["rows"] = [[t("মোট"), sale.subtotal]];
  if (sale.discount) rows.push([t("ছাড়"), -sale.discount]);
  if (sale.deliveryFee) rows.push([t("ডেলিভারি"), sale.deliveryFee]);
  rows.push([t("সর্বমোট"), sale.total, "bold"]);
  for (const p of s.payments.filter((p) => p.direction === "in")) rows.push([t("জমা ({0})", methodLabel(p.method)), p.amount]);
  if (sale.advanceUsed) rows.push([t("অগ্রিম থেকে"), sale.advanceUsed]);
  if (sale.due) rows.push([t("বাকি"), sale.due, "bold"]);
  if (s.party && s.party.balance > 0) rows.push([t("মোট পাওনা (আগের সহ)"), s.party.balance]);
  return {
    title: t("ইনভয়েস"),
    number: sale.invoiceNo,
    date: sale.date,
    createdAt: sale.createdAt,
    shop,
    party: s.party,
    customerName: sale.customerName,
    items: s.items.map((i) => ({ name: i.name, qty: i.qty, unit: i.unit, price: i.price, discount: i.discount, total: i.total })),
    rows,
    note: sale.note,
    logo,
    size,
    // বাকি থাকলে বা টাকা নেওয়ার জন্য QR; পুরো পরিশোধ হলেও রাখা থাকে, পরের বার কাজে লাগে
    qr: qr ?? null,
  };
}
