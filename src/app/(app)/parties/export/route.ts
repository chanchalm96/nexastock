import { withLang } from "@/lib/i18n-server";
import { t } from "@/lib/i18n";
import writeExcelFile from "write-excel-file/node";
import { requireCtx } from "@/lib/auth";
import { listParties } from "@/server/parties";

async function handleGET() {
  const ctx = await requireCtx("purchase");
  const header = [t("নাম"), t("ধরন"), t("ক্যাটাগরি"), t("ফোন"), t("ইমেইল"), t("ঠিকানা"), t("বাকি"), t("পাওনা/দেনা")].map((value) => ({ value, fontWeight: "bold" as const }));
  const rows: { value: string | number }[][] = [];
  let offset = 0;
  for (;;) {
    const { rows: page } = await listParties(ctx.shop.id, { limit: 1000, offset });
    for (const p of page) {
      rows.push([
        { value: p.name },
        { value: p.type === "customer" ? t("কাস্টমার") : t("সাপ্লায়ার") },
        { value: p.category ?? "" },
        { value: p.phone ?? "" },
        { value: p.email ?? "" },
        { value: p.address ?? "" },
        { value: Math.abs(p.balance) / 100 },
        { value: p.balance > 0 ? t("পাওনা") : p.balance < 0 ? t("দেনা") : "" },
      ]);
    }
    if (page.length < 1000) break;
    offset += 1000;
  }
  const buf = await writeExcelFile([header, ...rows]).toBuffer();
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="nexastock-parties.xlsx"',
    },
  });
}

export const GET = () => withLang(() => handleGET());
