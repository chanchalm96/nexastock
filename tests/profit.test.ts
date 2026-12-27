import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createProduct } from "@/server/products";
import { createParty } from "@/server/parties";
import { createPurchase } from "@/server/purchases";
import { createSale, editSale, getSale } from "@/server/sales";
import { createSaleReturn } from "@/server/returns";
import { itemSales, profitLoss } from "@/server/reports";
import { reportTable } from "@/server/report-tables";
import { todayDhaka } from "@/lib/format";
import { newShop } from "./helpers";

// একটা বিলের লাভ সব জায়গায় এক: বিক্রির পাতা, বিলের পাতা, লাভ-ক্ষতি, প্রোডাক্ট আর কাস্টমার অনুযায়ী রিপোর্ট
test("লাভ সব জায়গায় এক, আর এডিটে পুরোনো লাইনের কেনা দাম বদলায় না", async () => {
  const { actor } = await newShop();
  const today = todayDhaka();
  const a = await createProduct(actor, { name: "চেইন", salePrice: 30000, purchasePrice: 20000, openingStock: 10 });
  const b = await createProduct(actor, { name: "প্লাগ", salePrice: 15000, purchasePrice: 10000, openingStock: 10 });
  const cust = await createParty(actor, { type: "customer", name: "রহিম", phone: "01833333333" });
  const sup = await createParty(actor, { type: "supplier", name: "সাপ্লায়ার", phone: "01844444444" });

  // চেইন ২টা ৩০০ টাকা, প্লাগ ১টা ১৫০ (১০ টাকা ছাড়), বিলে ৫০ টাকা ছাড়, ডেলিভারি ১০০
  const { sale } = await createSale(actor, {
    clientKey: randomUUID(),
    partyId: cust.id,
    items: [{ productId: a.id, qty: 2, price: 30000 }, { productId: b.id, qty: 1, price: 15000, discount: 1000 }],
    discount: 5000,
    deliveryFee: 10000,
    payments: [{ method: "cash", amount: 79000 }],
  });
  const billProfit = sale.total - sale.deliveryFee - sale.costTotal;
  assert.equal(sale.costTotal, 2 * 20000 + 10000);
  assert.equal(billProfit, 74000 - 5000 - 50000); // ৬০০+১৪০-৫০ = ৬৯০, কেনা ৫০০ → ১৯০

  const pl = await profitLoss(actor.shopId, today, today);
  assert.equal(pl.gross, billProfit, "লাভ-ক্ষতিতে ডেলিভারি লাভ হিসেবে ধরা হয় না");
  const items = await itemSales(actor.shopId, today, today);
  assert.equal(Math.round(items.reduce((s, r) => s + r.revenue - r.cost, 0)), billProfit, "প্রোডাক্ট অনুযায়ী লাভের যোগফল বিলের লাভ");

  // মাঝে বেশি দামে কেনা: গড় কেনা দাম বদলায়
  await createPurchase(actor, { clientKey: randomUUID(), partyId: sup.id, items: [{ productId: a.id, qty: 8, price: 26000 }], payments: [{ method: "cash", amount: 208000 }] });

  // একই লাইন রেখে শুধু নোট বদলিয়ে এডিট: লাভ একই থাকে
  const e1 = await editSale(actor, sale.id, {
    partyId: cust.id,
    items: [{ productId: a.id, qty: 2, price: 30000 }, { productId: b.id, qty: 1, price: 15000, discount: 1000 }],
    discount: 5000,
    deliveryFee: 10000,
    payments: [{ method: "cash", amount: 79000 }],
    note: "এডিট",
  });
  assert.equal(e1.sale.costTotal, sale.costTotal, "এডিটে পুরোনো লাইনের কেনা দাম আগের মতো");
  const full = await getSale(actor.shopId, sale.id);
  assert.equal(full!.items.find((i) => i.productId === a.id)!.unitCost, 20000);

  // ফেরত: ১টা চেইন ফেরত, বিলের পাতা আর কাস্টমার রিপোর্টে লাভ মেলে
  const sItem = full!.items.find((i) => i.productId === a.id)!;
  await createSaleReturn(actor, { clientKey: randomUUID(), saleId: sale.id, items: [{ productId: a.id, saleItemId: sItem.id, qty: 1, price: 0 }], refund: 0 });
  const pl2 = await profitLoss(actor.shopId, today, today);
  const custRep = await reportTable(actor.shopId, "customers", today, today);
  const row = custRep.rows.find((r) => r.cells[0] === "রহিম")!;
  assert.equal(row.cells[4], pl2.gross, "কাস্টমার রিপোর্টের লাভে ফেরত বাদ");
  const billRep = await reportTable(actor.shopId, "sale_profit", today, today);
  assert.equal(billRep.rows[0].cells[5], pl2.gross);
});
