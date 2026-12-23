import writeExcelFile from "write-excel-file/node";

// সাধারণ টেবিল থেকে Excel ফাইল (টাকা পয়সা থেকে টাকায়)
export async function xlsxResponse(
  filename: string,
  columns: { label: string; type: "text" | "money" | "qty" | "count" | "date" }[],
  rows: (string | number)[][],
) {
  const header = columns.map((c) => ({ value: c.label, fontWeight: "bold" as const }));
  const body = rows.map((r) =>
    r.map((v, i) => {
      if (typeof v !== "number") return { value: v ?? "" };
      return { value: columns[i]?.type === "money" ? v / 100 : v, type: Number };
    }),
  );
  const buf = await writeExcelFile([header, ...body]).toBuffer();
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
