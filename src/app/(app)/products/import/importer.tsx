"use client";

import { t as tr } from "@/lib/i18n";
import { safe } from "@/lib/api-client";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { BASE_COLUMNS, headerKey, type BaseColumn } from "@/lib/product-columns";
import { parseMoney, parseQty, toBn } from "@/lib/format";
import { importAction } from "../actions";
import type { ImportRow } from "@/server/products";

type Field = { key: string; label: string };
type Target = BaseColumn | `attr:${string}` | "";

export function Importer({ fields }: { fields: Field[] }) {
  const [file, setFile] = useState<string | null>(null);
  const [header, setHeader] = useState<string[]>([]);
  const [data, setData] = useState<unknown[][]>([]);
  const [map, setMap] = useState<Target[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const targets: { id: Target; label: string }[] = [
    { id: "", label: tr("— বাদ দিন —") },
    ...BASE_COLUMNS.map((c) => ({ id: c.id as Target, label: c.label })),
    ...fields.map((f) => ({ id: `attr:${f.key}` as Target, label: f.label })),
  ];

  async function onFile(f: File) {
    setError(null);
    setResult(null);
    try {
      const { readSheet } = await import("read-excel-file/universal-single-thread");
      const rows = (await readSheet(await f.arrayBuffer())) as unknown[][];
      const nonEmpty = rows.filter((r) => r.some((c) => c !== null && String(c).trim() !== ""));
      if (nonEmpty.length < 2) throw new Error("ফাইলে হেডার আর অন্তত একটা সারি থাকতে হবে");
      const h = nonEmpty[0].map((c) => String(c ?? "").trim());
      // হেডার দেখে কলাম নিজে থেকে মেলানো
      const used = new Set<Target>();
      const m = h.map((name): Target => {
        const k = headerKey(name);
        const base = BASE_COLUMNS.find((c) => c.aliases.includes(k) || headerKey(c.label) === k);
        const field = fields.find((f) => headerKey(f.label) === k || headerKey(f.key) === k);
        const t: Target = base ? base.id : field ? `attr:${field.key}` : "";
        if (!t || used.has(t)) return "";
        used.add(t);
        return t;
      });
      setFile(f.name);
      setHeader(h);
      setData(nonEmpty.slice(1));
      setMap(m);
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("ফাইল পড়া যায়নি। .xlsx ফাইল দিন।"));
    }
  }

  const rows: ImportRow[] = useMemo(() => {
    return data.map((r) => {
      const out: ImportRow = { name: "", attributes: {} };
      map.forEach((t, i) => {
        const raw = r[i];
        if (!t || raw === null || raw === undefined) return;
        const s = String(raw).trim();
        if (t.startsWith("attr:")) out.attributes![t.slice(5)] = s;
        else if (t === "purchasePrice" || t === "salePrice") out[t] = parseMoney(s);
        else if (t === "wholesalePrice" || t === "mrp") out[t] = s ? parseMoney(s) : null;
        else if (t === "stock") out.stock = parseQty(s);
        else if (t === "lowStock") out.lowStock = s ? parseQty(s) : null;
        else out[t as "name" | "code" | "category" | "unit"] = s;
      });
      return out;
    });
  }, [data, map]);

  const hasName = map.includes("name");
  const valid = rows.filter((r) => r.name?.trim()).length;

  function doImport() {
    start(async () => {
      setError(null);
      const total = { created: 0, updated: 0, skipped: 0, errors: [] as string[] };
      const CHUNK = 500;
      for (let i = 0; i < rows.length; i += CHUNK) {
        setProgress(`${toBn(Math.min(i + CHUNK, rows.length))} / ${toBn(rows.length)} সারি...`);
        const r = await safe(importAction(rows.slice(i, i + CHUNK)));
        if (!r.ok) {
          setProgress(null);
          return setError(tr("{0}টা সারির পর থেমে গেছে: {1}", toBn(i), r.error));
        }
        total.created += r.data.created;
        total.updated += r.data.updated;
        total.skipped += r.data.skipped;
        total.errors.push(...r.data.errors);
      }
      setProgress(null);
      setResult(
        `${toBn(total.created)}টা নতুন প্রোডাক্ট যোগ হয়েছে, ${toBn(total.updated)}টা আপডেট হয়েছে` +
          (total.skipped ? `, ${toBn(total.skipped)}টা বাদ গেছে` : "") +
          "।" +
          (total.errors.length ? `\n${total.errors.slice(0, 10).join("\n")}` : ""),
      );
      setData([]);
      setFile(null);
    });
  }

  return (
    <div className="max-w-4xl space-y-4">
      <div className="card space-y-2 p-4 text-sm">
        <div className="font-semibold">{tr("কীভাবে করবেন")}</div>
        <ol className="list-decimal space-y-1 pl-5 text-slate-600">
          <li><a href="/products/export?sample=1" className="text-brand-700 underline">{tr("নমুনা Excel ফাইল")}</a> {tr("নামিয়ে নিন, অথবা আপনার নিজের ফাইলই দিন।")}</li>
          <li>{tr("প্রথম সারিতে কলামের নাম থাকতে হবে। শুধু নাম কলাম বাধ্যতামূলক।")}</li>
          <li>{tr("যে কোড আগেই আছে সেই প্রোডাক্ট আপডেট হবে (স্টক বদলাবে না), নতুন কোড হলে নতুন প্রোডাক্ট।")}</li>
        </ol>
      </div>

      <div className="card p-4">
        <input type="file" accept=".xlsx" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} className="block w-full text-sm" />
      </div>

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {result && (
        <div className="rounded-lg bg-brand-50 p-3 text-sm whitespace-pre-line text-brand-700">
          {result} <Link href="/products" className="font-medium underline">{tr("প্রোডাক্ট দেখুন")}</Link>
        </div>
      )}

      {file && (
        <div className="card space-y-4 p-4">
          <div className="font-semibold">{file}: {toBn(data.length)}{tr("টা সারি")}</div>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  {header.map((h, i) => (
                    <th key={i} className="min-w-36 align-top">
                      <div className="mb-1 text-xs text-slate-500">{tr("ফাইলে:")} {h || tr("(খালি)")}</div>
                      <select
                        className="input py-1 text-sm"
                        value={map[i]}
                        onChange={(e) => setMap((m) => m.map((v, j) => (j === i ? (e.target.value as Target) : v)))}
                      >
                        {targets.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                      </select>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.slice(0, 8).map((r, i) => (
                  <tr key={i}>
                    {header.map((_, j) => <td key={j} className={map[j] ? "" : "text-slate-300"}>{String(r[j] ?? "")}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!hasName && <p className="text-sm text-red-600">{tr("কোন কলামে প্রোডাক্টের নাম আছে সেটা বেছে দিন।")}</p>}
          {progress && <p className="text-sm text-slate-600">{progress}</p>}
          <button className="btn-primary" disabled={!hasName || pending || valid === 0} onClick={doImport}>
            {pending ? tr("ইমপোর্ট হচ্ছে...") : tr("{0}টা প্রোডাক্ট ইমপোর্ট করুন", toBn(valid))}
          </button>
        </div>
      )}
    </div>
  );
}
