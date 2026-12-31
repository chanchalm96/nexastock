import { isLow } from "@/server/products";
import { t, trMap } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { requireCtx } from "@/lib/auth";
import { can, canSeeCost } from "@/lib/permissions";
import { getCategories, getFields, getProduct, stockHistory } from "@/server/products";
import { DEFAULT_UNITS } from "@/lib/business-types";
import { qtyText, tk, toBn, dateText, timeText, todayDhaka } from "@/lib/format";
import { PageBody, PageHeader, Stat } from "@/components/page";
import { ProductForm } from "../product-form";
import { getProductImage } from "@/server/product-images";
import { pendingOrderQty } from "@/server/orders";
import { ActiveToggle, StockAdjust } from "./stock-adjust";

const KIND: Record<string, string> = trMap({
  opening: "শুরুর স্টক",
  sale: "বিক্রি",
  sale_return: "বিক্রি ফেরত",
  purchase_return: "কেনা ফেরত",
  purchase: "কেনা",
  adjust: "স্টক ঠিক করা",
});

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCtx("viewProducts");
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const p = await getProduct(ctx.shop.id, id);
  if (!p) notFound();
  const edit = can(ctx.role, "editProducts");
  const showCost = canSeeCost(ctx.role, ctx.shop.settings);
  const [fields, cats, moves, image] = await Promise.all([getFields(ctx.shop.id), getCategories(ctx.shop.id), stockHistory(ctx.shop.id, id), getProductImage(ctx.shop.id, id)]);
  const pend = (await pendingOrderQty(ctx.shop.id, [id])).get(id);
  const stockSub = [pend?.reserved ? t("অর্ডারে আটকে {0}", qtyText(pend.reserved)) : "", pend?.incoming ? t("আসছে {0}", qtyText(pend.incoming)) : ""].filter(Boolean).join(" · ") || undefined;

  return (
    <>
      <PageHeader title={p.name} sub={p.code ?? undefined} back="/products" actions={edit && <ActiveToggle id={p.id} active={p.active} />} />
      <PageBody className="space-y-6">
        {image && <img src={image} alt={p.name} className="h-32 w-32 rounded-xl border border-slate-200 object-cover" />}
        {!p.active && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{t("এই প্রোডাক্ট তালিকা থেকে লুকানো আছে।")}</p>}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label={t("স্টক")} value={p.isService ? t("সার্ভিস") : `${qtyText(p.stock)} ${t(p.unit ?? "")}`} tone={isLow(p, ctx.shop.settings.defaultLowStock) ? "bad" : "default"} sub={stockSub} />
          <Stat label={t("বিক্রি দাম")} value={tk(p.salePrice)} sub={[p.wholesalePrice ? t("পাইকারি {0}", tk(p.wholesalePrice)) : "", p.mrp ? t("MRP {0}", tk(p.mrp)) : "", p.discount ? t("ছাড় {0}", p.discountPct ? `${toBn(p.discount / 100)}%` : tk(p.discount)) : ""].filter(Boolean).join(" · ") || undefined} />
          {showCost && <Stat label={t("গড় কেনা দাম")} value={tk(p.avgCost)} />}
          {showCost && !p.isService && <Stat label={t("স্টকের দাম")} value={tk(Math.max(0, p.stock) * p.avgCost)} />}
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div>
            {edit ? (
              <ProductForm
                fields={fields.map((f) => ({ key: f.key, label: f.label, type: f.type, options: f.options }))}
                categories={cats.map((c) => ({ id: c.id, name: c.name }))}
                units={DEFAULT_UNITS}
                showCost={showCost}
                initial={{
                  id: p.id,
                  name: p.name,
                  code: p.code,
                  categoryId: p.categoryId,
                  unit: p.unit,
                  purchasePrice: p.purchasePrice,
                  salePrice: p.salePrice,
                  wholesalePrice: p.wholesalePrice,
                  mrp: p.mrp,
                  lowStock: p.lowStock,
                  attributes: p.attributes,
                  isService: p.isService,
                  discount: p.discount,
                  discountPct: p.discountPct,
                  image,
                }}
              />
            ) : (
              <div className="card space-y-1 p-4 text-sm">
                {fields.map((f) => p.attributes[f.key] && <div key={f.key}><span className="text-slate-500">{t(f.label)}:</span> {p.attributes[f.key]}</div>)}
              </div>
            )}
          </div>
          <div className="space-y-6">
            {edit && !p.isService && <StockAdjust id={p.id} stock={p.stock} unit={t(p.unit ?? "")} />}
            <div className="card">
              <div className="border-b border-slate-200 p-3 font-semibold">{t("স্টকের হিসাব")}</div>
              {moves.length === 0 ? (
                <p className="p-3 text-sm text-slate-500">{t("এখনো কোনো আসা-যাওয়া নেই।")}</p>
              ) : (
                <table className="table">
                  <tbody>
                    {moves.map((m) => {
                      const d = todayDhaka(m.createdAt);
                      return (
                        <tr key={m.id}>
                          <td>
                            <div>{KIND[m.kind] ?? m.kind}</div>
                            <div className="text-xs text-slate-500">{dateText(d)} · {timeText(m.createdAt)}{m.note && m.kind === "adjust" ? ` · ${m.note}` : ""}</div>
                          </td>
                          <td className={`text-right font-medium ${m.qty < 0 ? "text-red-600" : "text-brand-700"}`}>{m.qty > 0 ? "+" : ""}{qtyText(m.qty)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </PageBody>
    </>
  );
}
