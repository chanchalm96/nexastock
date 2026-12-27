import { oldUnitCosts } from "@/server/sales";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { can, canSeeCost } from "@/lib/permissions";
import { db, schema } from "@/db";
import { getSale } from "@/server/sales";
import { isUuid } from "@/server/ledger";
import { moneyInput, toBn } from "@/lib/format";
import { PageBody, PageHeader } from "@/components/page";
import { DEFAULT_UNITS, businessType } from "@/lib/business-types";
import { SaleScreen, type Draft } from "../../new/sale-screen";

// বিক্রি এডিট (মালিক): বিক্রির পাতাতেই আগের লাইন বসানো থাকে, সেভ করলে একই নম্বরে বদলায়
export default async function EditSalePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCtx("deleteRecords");
  if (!isUuid(id)) notFound();
  const s = await getSale(ctx.shop.id, id);
  if (!s) notFound();
  const sale = s.sale;
  const blocked = sale.voidedAt
    ? t("বাতিল করা বিক্রি এডিট করা যায় না।")
    : sale.returnedTotal > 0
      ? t("এই বিক্রির কিছু মাল ফেরত হয়েছে, তাই এডিট করা যাবে না।")
      : sale.salesOrderId || sale.advanceUsed > 0
        ? t("অর্ডার থেকে আসা বিক্রি এডিট করা যায় না। বাতিল করে নতুন করে লিখুন।")
        : null;
  if (blocked) {
    return (
      <>
        <PageHeader title={t("বিক্রি #{0} এডিট", toBn(sale.invoiceNo))} back={`/sales/${sale.id}`} />
        <PageBody className="max-w-xl">
          <p className="rounded-lg bg-amber-50 p-4 text-amber-800">{blocked}</p>
          <Link href={`/sales/${sale.id}`} className="btn-secondary mt-3 inline-flex">{t("বিক্রির বিস্তারিত")}</Link>
        </PageBody>
      </>
    );
  }

  const ids = s.items.map((i) => i.productId).filter(Boolean) as string[];
  const prods = ids.length
    ? await db.select().from(schema.products).where(and(eq(schema.products.shopId, ctx.shop.id), inArray(schema.products.id, ids)))
    : [];
  const byId = new Map(prods.map((p) => [p.id, p]));
  const showCost = canSeeCost(ctx.role, ctx.shop.settings);
  const oldQty: Record<string, number> = {};
  for (const i of s.items) if (i.productId) oldQty[i.productId] = (oldQty[i.productId] ?? 0) + i.qty;
  // এডিটে আগের মালের কেনা দাম আগের বিলের মতোই থাকে (সার্ভারের editSale-ও তাই করে), তাই লাভ একই দেখায়
  const oldCost = Object.fromEntries(oldUnitCosts(s.items));

  const draft: Draft = {
    v: 1,
    clientKey: sale.clientKey,
    date: sale.date,
    dateTouched: true,
    lines: s.items
      .filter((i) => i.productId && byId.has(i.productId))
      .map((i) => {
        const p = byId.get(i.productId!)!;
        return {
          productId: p.id,
          name: i.name,
          code: p.code,
          unit: i.unit ?? p.unit,
          stock: p.stock,
          isService: p.isService,
          qty: String(i.qty),
          price: moneyInput(i.price),
          discount: moneyInput(i.discount),
          discTouched: true,
          retail: p.salePrice,
          wholesale: p.wholesalePrice ?? null,
          pd: p.discount ?? null,
          pdPct: p.discountPct,
          ...(showCost ? { cost: oldCost[p.id] ?? p.avgCost } : {}),
        };
      }),
    party: s.party ? { id: s.party.id, name: s.party.name, phone: s.party.phone, balance: s.party.balance, type: s.party.type } : null,
    customerName: sale.customerName ?? "",
    discount: moneyInput(sale.discount),
    discountPct: false,
    delivery: moneyInput(sale.deliveryFee),
    payments: s.payments.length ? s.payments.map((p) => ({ method: p.method, amount: moneyInput(p.amount) })) : [{ method: "cash", amount: "" }],
    paidTouched: true,
    note: sale.note ?? "",
    editOldQty: oldQty,
    ...(showCost ? { editOldCost: oldCost } : {}),
    updatedAt: Date.now(),
  };

  return (
    <>
      <PageHeader title={t("বিক্রি #{0} এডিট", toBn(sale.invoiceNo))} back={`/sales/${sale.id}`} />
      <div className="mx-auto max-w-7xl px-4 lg:px-6">
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          {t("সেভ করলে আগের লাইনের স্টক, টাকা আর বাকি উল্টো এন্ট্রি দিয়ে ফেরত যাবে, তারপর নতুন লাইন বসবে। ইনভয়েস নম্বর একই থাকবে।")}
        </p>
      </div>
      <SaleScreen
        edit={{ id: sale.id, invoiceNo: sale.invoiceNo, draft }}
        storageKey={`nx:sale-edit:${ctx.shop.id}:${ctx.user.id}:${sale.id}`}
        canBackdate={can(ctx.role, "viewCost")}
        allowBelowCost={!!ctx.shop.settings.allowBelowCost}
        blockNoStock={!!ctx.shop.settings.blockNoStock}
        canAddProduct={can(ctx.role, "editProducts")}
        units={[...new Set([...(businessType(ctx.shop.businessType).units ?? []), ...DEFAULT_UNITS])]}
      />
    </>
  );
}
