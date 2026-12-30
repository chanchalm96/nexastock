// Excel (.xlsx) বা CSV ফাইল থেকে সারি পড়া, ফাঁকা সারি বাদ দিয়ে
export async function readRows(f: File): Promise<unknown[][]> {
  return readRowsFrom(f.name, await f.arrayBuffer(), f.type);
}

// ফাইলের নাম আর বাইট থেকে (সার্ভারে, Android অ্যাপের পাঠানো ফাইল)
export async function readRowsFrom(fileName: string, buf: ArrayBuffer, mime = ""): Promise<unknown[][]> {
  const name = fileName.toLowerCase();
  let rows: unknown[][];
  if (name.endsWith(".csv") || mime === "text/csv") {
    rows = parseCsv(stripBom(new TextDecoder().decode(buf)));
  } else {
    const { readSheet } = await import("read-excel-file/universal-single-thread");
    rows = (await readSheet(buf)) as unknown[][];
  }
  return rows.filter((r) => r.some((c) => c !== null && c !== undefined && String(c).trim() !== ""));
}

function stripBom(s: string) {
  return s.charCodeAt(0) === 0xfeff ? s.slice(1) : s;
}

// কমা বা সেমিকোলন দিয়ে আলাদা, উদ্ধৃতি চিহ্নের ভেতরে কমা/নতুন লাইন চলে
export function parseCsv(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  const sep = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  const out: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else q = false;
      } else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      out.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    out.push(row);
  }
  return out;
}
