import { withLang } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { xlsxResponse } from "@/lib/xlsx";
import { listParties } from "@/server/parties";

// বাকির খাতা Excel-এ
async function handleGET(req: Request) {
  const ctx = await requireCtx("collectDue");
  const sideParam = new URL(req.url).searchParams.get("side");
  const seeSuppliers = can(ctx.role, "purchase");
  const side = sideParam === "payable" && seeSuppliers ? "payable" : sideParam === "receivable" || !seeSuppliers ? "receivable" : "any";
  const rows: (string | number)[][] = [];
  for (let offset = 0; ; offset += 1000) {
    const { rows: page } = await listParties(ctx.shop.id, { balance: side, type: seeSuppliers ? undefined : "customer", limit: 1000, offset });
    for (const p of page) {
      rows.push([p.name, p.type === "customer" ? t("কাস্টমার") : t("সাপ্লায়ার"), p.phone ?? "", p.address ?? "", p.balance > 0 ? t("পাওনা") : t("দেনা"), Math.abs(p.balance)]);
    }
    if (page.length < 1000) break;
  }
  return xlsxResponse(
    `nexastock-dues.xlsx`,
    [
      { label: t("নাম"), type: "text" },
      { label: t("ধরন"), type: "text" },
      { label: t("ফোন"), type: "text" },
      { label: t("ঠিকানা"), type: "text" },
      { label: t("পাওনা/দেনা"), type: "text" },
      { label: t("বাকি"), type: "money" },
    ],
    rows,
  );
}

export const GET = (req: Request) => withLang(() => handleGET(req));
