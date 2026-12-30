import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { db, schema } from "@/db";
import { canEditPurchase, getPurchase } from "@/server/purchases";
import { isUuid } from "@/server/ledger";
import { moneyInput, toBn } from "@/lib/format";
import { PageBody, PageHeader } from "@/components/page";
import { DEFAULT_UNITS, businessType } from "@/lib/business-types";
import { PurchaseScreen, type Draft } from "../../new/purchase-screen";

// কেনা এডিট (মালিক): কেনার পাতাতেই আগের লাইন বসানো থাকে, সেভ করলে একই নম্বরে বদলায়
export default async function EditPurchasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCtx("deleteRecords");
  if (!isUuid(id)) notFound();
  const p = await getPurchase(ctx.shop.id, id);
  if (!p) notFound();
  const pur = p.pur;
  const title = t("কেনা #{0} এডিট", toBn(pur.billNo));
  if (!canEditPurchase(pur)) {
    return (
      <>
        <PageHeader title={title} back={`/purchases/${pur.id}`} />
        <PageBody className="max-w-xl">
          <p className="rounded-lg bg-amber-50 p-4 text-amber-800">
            {pur.voidedAt ? t("বাতিল করা কেনা এডিট করা যায় না।") : t("অর্ডার থেকে আসা কেনা এডিট করা যায় না। বাতিল করে নতুন করে লিখুন।")}
          </p>
          <Link href={`/purchases/${pur.id}`} className="btn-secondary mt-3 inline-flex">{t("কেনার বিস্তারিত")}</Link>
        </PageBody>
      </>
    );
  }

  const ids = p.items.map((i) => i.productId).filter(Boolean) as string[];
  const prods = ids.length
    ? await db.select().from(schema.products).where(and(eq(schema.products.shopId, ctx.shop.id), inArray(schema.products.id, ids)))
    : [];
  const byId = new Map(prods.map((x) => [x.id, x]));
  const draft: Draft = {
    v: 1,
    clientKey: pur.clientKey,
    date: pur.date,
    dateTouched: true,
    party: { id: p.party.id, name: p.party.name, phone: p.party.phone, balance: p.party.balance, type: p.party.type },
    supplierBillNo: pur.supplierBillNo ?? "",
    lines: p.items
      .filter((i) => i.productId && byId.has(i.productId))
      .map((i) => {
        const x = byId.get(i.productId!)!;
        return {
          uid: i.id.slice(0, 8),
          productId: x.id,
          name: i.name,
          code: x.code,
          unit: x.unit,
          stock: x.stock,
          qty: String(i.qty),
          price: moneyInput(i.price),
          salePrice: moneyInput(i.salePrice || x.salePrice),
          oldSale: x.salePrice,
        };
      }),
    discount: moneyInput(pur.discount),
    credit: p.payments.length === 0,
    payments: p.payments.length ? p.payments.map((c) => ({ method: c.method, amount: moneyInput(c.amount) })) : [{ method: "cash", amount: "" }],
    paidTouched: true,
    note: pur.note ?? "",
  };

  return (
    <>
      <PageHeader title={title} back={`/purchases/${pur.id}`} />
      <div className="mx-auto max-w-7xl px-4 pt-4 lg:px-6">
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          {t("সেভ করলে আগের লাইনের স্টক, গড় কেনা দাম, টাকা আর সাপ্লায়ারের দেনা উল্টো এন্ট্রি দিয়ে ফেরত যাবে, তারপর নতুন লাইন বসবে। কেনার নম্বর একই থাকবে। আগে হওয়া বিক্রির লাভ বদলাবে না।")}
        </p>
      </div>
      <PurchaseScreen
        edit={{ id: pur.id, billNo: pur.billNo, draft }}
        storageKey={`nx:purchase-edit:${ctx.shop.id}:${ctx.user.id}:${pur.id}`}
        canAddProduct={can(ctx.role, "editProducts")}
        units={[...new Set([...(businessType(ctx.shop.businessType).units ?? []), ...DEFAULT_UNITS])]}
      />
    </>
  );
}
