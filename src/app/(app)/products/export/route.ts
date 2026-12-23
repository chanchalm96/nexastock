import { withLang } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import writeExcelFile from "write-excel-file/node";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getFields, listProducts } from "@/server/products";
import { BASE_COLUMNS } from "@/lib/product-columns";

// /products/export        -> সব প্রোডাক্টের Excel
// /products/export?sample=1 -> ইমপোর্টের নমুনা ফাইল
async function handleGET(req: Request) {
  const ctx = await requireCtx("viewProducts");
  const url = new URL(req.url);
  const sample = url.searchParams.get("sample") === "1";
  const low = url.searchParams.get("low") === "1";
  const fields = await getFields(ctx.shop.id);
  const showCost = can(ctx.role, "viewCost");
  const base = BASE_COLUMNS.filter((c) => showCost || c.id !== "purchasePrice");
  const header = [...base.map((c) => c.label), ...fields.map((f) => f.label)].map((value) => ({ value, fontWeight: "bold" as const }));

  type Cell = { value: string | number } | null;
  const rows: Cell[][] = [];
  if (sample) {
    rows.push(
      [
        ...base.map((c): Cell => {
          const ex: Record<string, string | number> = { name: t("ক্লাচ প্লেট"), code: "CP-101", category: t("ইঞ্জিন পার্টস"), unit: t("পিস"), purchasePrice: 700, salePrice: 850, wholesalePrice: 800, mrp: 900, stock: 10, lowStock: 2 };
          return { value: ex[c.id] };
        }),
        ...fields.map((f): Cell => ({ value: f.key === "bike_model" ? "R15 V3, MT15" : "" })),
      ],
    );
  } else {
    let offset = 0;
    for (;;) {
      const { rows: page } = await listProducts(ctx.shop.id, { limit: 1000, offset, low });
      for (const p of page) {
        const v: Record<string, string | number> = {
          name: p.name,
          code: p.code ?? "",
          category: p.category ?? "",
          unit: p.unit,
          purchasePrice: (p.avgCost || p.purchasePrice) / 100,
          salePrice: p.salePrice / 100,
          wholesalePrice: p.wholesalePrice ? p.wholesalePrice / 100 : "",
          mrp: p.mrp ? p.mrp / 100 : "",
          stock: p.stock,
          lowStock: p.lowStock ?? "",
        };
        rows.push([...base.map((c) => ({ value: v[c.id] })), ...fields.map((f) => ({ value: p.attributes[f.key] ?? "" }))]);
      }
      if (page.length < 1000) break;
      offset += 1000;
    }
  }
  const buf = await writeExcelFile([header, ...rows]).toBuffer();
  const name = sample ? "nexastock-product-sample.xlsx" : "nexastock-products.xlsx";
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
    },
  });
}

export const GET = (req: Request) => withLang(() => handleGET(req));
