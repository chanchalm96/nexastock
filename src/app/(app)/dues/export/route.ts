import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { xlsxResponse } from "@/lib/xlsx";
import { listParties } from "@/server/parties";

// বাকির খাতা Excel-এ
export async function GET(req: Request) {
  const ctx = await requireCtx("collectDue");
  const sideParam = new URL(req.url).searchParams.get("side");
  const seeSuppliers = can(ctx.role, "purchase");
  const side = sideParam === "payable" && seeSuppliers ? "payable" : sideParam === "receivable" || !seeSuppliers ? "receivable" : "any";
  const rows: (string | number)[][] = [];
  for (let offset = 0; ; offset += 1000) {
    const { rows: page } = await listParties(ctx.shop.id, { balance: side, type: seeSuppliers ? undefined : "customer", limit: 1000, offset });
    for (const p of page) {
      rows.push([p.name, p.type === "customer" ? "কাস্টমার" : "সাপ্লায়ার", p.phone ?? "", p.address ?? "", p.balance > 0 ? "পাওনা" : "দেনা", Math.abs(p.balance)]);
    }
    if (page.length < 1000) break;
  }
  return xlsxResponse(
    `nexastock-dues.xlsx`,
    [
      { label: "নাম", type: "text" },
      { label: "ধরন", type: "text" },
      { label: "ফোন", type: "text" },
      { label: "ঠিকানা", type: "text" },
      { label: "পাওনা/দেনা", type: "text" },
      { label: "বাকি", type: "money" },
    ],
    rows,
  );
}
