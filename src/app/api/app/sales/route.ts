import { withLang } from "@/lib/i18n-server";
import { can, canSeeCost } from "@/lib/permissions";
import { todayDhaka } from "@/lib/format";
import { createSale, listSales, type SaleInput } from "@/server/sales";
import { isDate } from "@/server/ledger";
import { appJson } from "@/server/app-api";

// বিক্রির তালিকা (সার্ভারে সেভ হওয়াগুলো)
async function handleGET(req: Request) {
  const sp = new URL(req.url).searchParams;
  return appJson(async (ctx) => {
    const seeAll = can(ctx.role, "viewCost");
    const r = await listSales(ctx.shop.id, {
      from: sp.get("from") ?? undefined,
      to: sp.get("to") ?? undefined,
      q: sp.get("q") ?? undefined,
      partyId: sp.get("party") ?? undefined,
      status: sp.get("status") === "due" ? "due" : undefined,
      // কর্মচারী শুধু নিজের বিক্রি দেখে না, ওয়েবের তালিকার মতোই সব দেখে
      limit: Math.min(100, Number(sp.get("limit")) || 50),
      offset: Number(sp.get("offset")) || 0,
    });
    return {
      count: r.count,
      total: r.total,
      due: r.due,
      items: r.rows.map((x) => ({
        id: x.sale.id,
        invoiceNo: x.sale.invoiceNo,
        date: x.sale.date,
        createdAt: x.sale.createdAt,
        party: x.party,
        partyCategory: x.partyCategory,
        customerName: x.sale.customerName,
        seller: x.seller,
        itemCount: x.itemCount,
        total: x.sale.total,
        returnedTotal: x.sale.returnedTotal,
        paid: x.sale.paid,
        due: x.sale.due,
        voided: !!x.sale.voidedAt,
        clientKey: x.sale.clientKey,
        profit: seeAll ? x.sale.total - x.sale.deliveryFee - x.sale.costTotal : null,
      })),
    };
  });
}

// অ্যাপ থেকে বিক্রি সেভ। ওয়েবের /api/sales-এর মতোই (একই client_key আবার এলে আগের বিক্রি ফেরত)।
// পার্থক্য শুধু তারিখে: নেট ছাড়া করা বিক্রি পরে সিঙ্ক হলেও যেদিন বিক্রি হয়েছে সেই তারিখ থাকে।
// কর্মচারীর জন্য সেটা শুধু গত ৩ দিনের মধ্যে হলে; না হলে আজকের তারিখ।
async function handlePOST(req: Request) {
  const input = (await req.json()) as SaleInput;
  return appJson(
    async (ctx) => {
      if (!can(ctx.role, "viewCost")) {
        const today = todayDhaka();
        const oldest = todayDhaka(new Date(Date.now() - 3 * 86400000));
        input.date = isDate(input.date) && input.date <= today && input.date >= oldest ? input.date : undefined;
      }
      // কোটেশন বা সেলস অর্ডার থেকে এলে সার্ভার নিজেই যাচাই করে (অগ্রিম শুধু অর্ডার থেকে)
      input.quotationId = input.quotationId || null;
      input.salesOrderId = input.salesOrderId || null;
      const r = await createSale({ shopId: ctx.shop.id, userId: ctx.user.id }, input);
      const showCost = canSeeCost(ctx.role, ctx.shop.settings);
      return {
        id: r.sale.id,
        invoiceNo: r.sale.invoiceNo,
        date: r.sale.date,
        total: r.sale.total,
        paid: r.sale.paid,
        due: r.sale.due,
        duplicate: r.duplicate,
        profit: showCost ? r.sale.total - r.sale.deliveryFee - r.sale.costTotal : null,
      };
    },
    "sell",
    { write: true },
  );
}

export const GET = (req: Request) => withLang(() => handleGET(req));
export const POST = (req: Request) => withLang(() => handlePOST(req));
