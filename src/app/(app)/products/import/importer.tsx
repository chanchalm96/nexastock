"use client";

import { t as tr } from "@/lib/i18n";
import { safe } from "@/lib/api-client";
import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { BASE_COLUMNS, headerKey, type BaseColumn } from "@/lib/product-columns";
import { parseMoney, parseQty, toBn } from "@/lib/format";
import { importAction, previewImportAction } from "../actions";
import { FileDrop } from "@/components/file-drop";
import { readRows } from "@/lib/sheet-read";
import { detectSource } from "@/lib/import-sources";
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
  const [source, setSource] = useState<string | null>(null);
  const [existing, setExisting] = useState<number | null>(null);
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
      const nonEmpty = await readRows(f);
      if (nonEmpty.length < 2) throw new Error(tr("ফাইলে হেডার আর অন্তত একটা সারি থাকতে হবে"));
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
      setSource(detectSource(h, "products"));
      setHeader(h);
      setData(nonEmpty.slice(1));
      setMap(m);
    } catch (e) {
      setFile(null);
      setError(e instanceof Error && e.message.length < 120 ? e.message : tr("ফাইল পড়া যায়নি। Excel (.xlsx) বা CSV ফাইল দিন।"));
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

  // ইমপোর্টের আগে সমস্যা দেখানো
  const issues = useMemo(() => {
    const named = rows.filter((r) => r.name?.trim());
    const codes = new Map<string, number>();
    const names = new Map<string, number>();
    for (const r of named) {
      const c = r.code?.trim();
      if (c) codes.set(c, (codes.get(c) ?? 0) + 1);
      else {
        const k = r.name!.trim().toLowerCase().replace(/\s+/g, " ");
        names.set(k, (names.get(k) ?? 0) + 1);
      }
    }
    const extra = (m: Map<string, number>) => [...m.values()].reduce((a, n) => a + (n > 1 ? n - 1 : 0), 0);
    return {
      noName: rows.length - named.length,
      zeroPrice: map.includes("salePrice") ? named.filter((r) => !r.salePrice).length : 0,
      noCode: named.filter((r) => !r.code?.trim()).length,
      dup: extra(codes) + extra(names),
    };
  }, [rows, map]);

  useEffect(() => {
    setExisting(null);
    if (!hasName || !rows.length) return;
    let live = true;
    const tm = setTimeout(async () => {
      const r = await safe(previewImportAction(rows.filter((x) => x.name?.trim()).map((x) => ({ name: x.name, code: x.code ?? null }))));
      if (live && r.ok) setExisting(r.data.existing);
    }, 300);
    return () => {
      live = false;
      clearTimeout(tm);
    };
  }, [rows, hasName]);

  function doImport() {
    start(async () => {
      setError(null);
      const total = { created: 0, updated: 0, skipped: 0, errors: [] as string[] };
      const CHUNK = 500;
      for (let i = 0; i < rows.length; i += CHUNK) {
        setProgress(tr("{0} / {1} সারি...", toBn(Math.min(i + CHUNK, rows.length)), toBn(rows.length)));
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
        tr("{0}টা নতুন প্রোডাক্ট যোগ হয়েছে, {1}টা আপডেট হয়েছে।", toBn(total.created), toBn(total.updated)) +
          (total.skipped ? " " + tr("{0}টা সারি বাদ গেছে।", toBn(total.skipped)) : "") +
          (total.errors.length ? `\n${total.errors.slice(0, 10).join("\n")}` : ""),
      );
      setData([]);
      setFile(null);
      setSource(null);
    });
  }

  return (
    <div className="max-w-4xl space-y-4">
      <div className="card space-y-2 p-4 text-sm">
        <div className="font-semibold">{tr("কীভাবে করবেন")}</div>
        <ol className="list-decimal space-y-1 pl-5 text-slate-600">
          <li>{tr("HishabPati, Loyverse বা অন্য সফটওয়্যার থেকে নামানো প্রোডাক্টের Excel বা CSV ফাইল সোজা দিন, কলাম নিজে থেকে মিলে যাবে।")}</li>
          <li>{tr("নিজে বানাতে চাইলে")} <a href="/products/export?sample=1" className="text-brand-700 underline">{tr("নমুনা Excel ফাইলটা নামিয়ে নিন")}</a>{tr("। প্রথম সারিতে কলামের নাম থাকবে, শুধু নাম বাধ্যতামূলক।")}</li>
          <li>{tr("একই কোড, আর কোড না থাকলে একই নামের প্রোডাক্ট আগে থাকলে সেটা আপডেট হবে (স্টক বদলাবে না)। তাই একই ফাইল আবার দিলেও দুইবার যোগ হবে না।")}</li>
        </ol>
      </div>

      <div className="card p-4">
        <FileDrop
          accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          hint={tr("Excel (.xlsx) বা CSV ফাইল")}
          title={tr("প্রোডাক্টের ফাইল এখানে টেনে আনুন")}
          fileName={file}
          onFile={onFile}
        />
      </div>

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {result && (
        <div className="rounded-lg bg-brand-50 p-3 text-sm whitespace-pre-line text-brand-700">
          {result} <Link href="/products" className="font-medium underline">{tr("প্রোডাক্ট দেখুন")}</Link>
        </div>
      )}

      {file && (
        <div className="card space-y-4 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="font-semibold">{file}: {toBn(data.length)}{tr("টা সারি")}</div>
            {source && <span className="badge bg-brand-50 text-brand-700">{tr("{0}-এর ফাইল চেনা গেছে", source)}</span>}
          </div>
          {hasName && (
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="font-medium">{tr("{0}টা প্রোডাক্ট ইমপোর্ট হবে", toBn(valid - issues.dup))}</div>
                {existing !== null && (
                  <div className="text-slate-600">{tr("নতুন {0}টা, আগে থেকে আছে {1}টা (আপডেট হবে)", toBn(Math.max(0, valid - issues.dup - existing)), toBn(existing))}</div>
                )}
              </div>
              {(issues.noName > 0 || issues.zeroPrice > 0 || issues.dup > 0 || issues.noCode > 0) && (
                <ul className="space-y-0.5 rounded-lg bg-amber-50 p-3 text-amber-800">
                  {issues.noName > 0 && <li>{tr("{0}টা সারিতে নাম নেই, বাদ যাবে", toBn(issues.noName))}</li>}
                  {issues.dup > 0 && <li>{tr("{0}টা সারি ফাইলে দুইবার আছে, একটাই নেওয়া হবে", toBn(issues.dup))}</li>}
                  {issues.zeroPrice > 0 && <li>{tr("{0}টার বিক্রি দাম ০, পরে দাম বসিয়ে নিন", toBn(issues.zeroPrice))}</li>}
                  {issues.noCode > 0 && <li>{tr("{0}টার কোড নেই, নাম দিয়ে মেলানো হবে", toBn(issues.noCode))}</li>}
                </ul>
              )}
            </div>
          )}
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
