import writeExcelFile from "write-excel-file/node";
import { requireCtx } from "@/lib/auth";
import { listParties } from "@/server/parties";

export async function GET() {
  const ctx = await requireCtx("purchase");
  const header = ["নাম", "ধরন", "ফোন", "ঠিকানা", "বাকি", "পাওনা/দেনা"].map((value) => ({ value, fontWeight: "bold" as const }));
  const rows: { value: string | number }[][] = [];
  let offset = 0;
  for (;;) {
    const { rows: page } = await listParties(ctx.shop.id, { limit: 1000, offset });
    for (const p of page) {
      rows.push([
        { value: p.name },
        { value: p.type === "customer" ? "কাস্টমার" : "সাপ্লায়ার" },
        { value: p.phone ?? "" },
        { value: p.address ?? "" },
        { value: Math.abs(p.balance) / 100 },
        { value: p.balance > 0 ? "পাওনা" : p.balance < 0 ? "দেনা" : "" },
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
