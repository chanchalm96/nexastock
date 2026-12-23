"use client";

import { t } from "@/lib/i18n";
import { safe } from "@/lib/api-client";
import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { headerKey } from "@/lib/product-columns";
import { parseMoney, toBn } from "@/lib/format";
import { importPartiesAction, previewPartiesAction } from "../actions";
import { FileDrop } from "@/components/file-drop";
import { readRows } from "@/lib/sheet-read";
import { detectSource, isWalkIn } from "@/lib/import-sources";
import type { PartyImportRow } from "@/server/parties";

type Col = "name" | "type" | "phone" | "email" | "category" | "address" | "amount" | "side" | "";
const COLS: { id: Col; label: string; aliases: string[] }[] = [
  { id: "name", label: "নাম", aliases: ["name", "party", "party name", "customer", "customer name", "supplier name", "নাম"] },
  { id: "type", label: "ধরন (কাস্টমার/সাপ্লায়ার)", aliases: ["type", "party type", "ধরন", "পার্টির ধরন"] },
  { id: "phone", label: "ফোন", aliases: ["phone", "mobile", "phone number", "mobile number", "contact", "ফোন", "মোবাইল"] },
  { id: "email", label: "ইমেইল", aliases: ["email", "e-mail", "email address", "mail", "ইমেইল"] },
  { id: "category", label: "ক্যাটাগরি", aliases: ["category", "group", "customer group", "customer category", "ক্যাটাগরি", "গ্রুপ"] },
  { id: "address", label: "ঠিকানা", aliases: ["address", "ঠিকানা"] },
  { id: "amount", label: "আগের বাকি (টাকা)", aliases: ["balance", "due", "amount", "opening balance", "initial balance", "previous due", "বাকি", "ব্যালান্স", "আগের বাকি"] },
  { id: "side", label: "পাওনা না দেনা", aliases: ["due type", "balance type", "type of balance", "পাওনা/দেনা"] },
];

function readType(s: string): "customer" | "supplier" | null {
  const k = s.toLowerCase();
  if (k.includes("supplier") || k.includes("সাপ্লায়ার") || k.includes("vendor")) return "supplier";
  if (k.includes("customer") || k.includes("কাস্টমার") || k.includes("ক্রেতা")) return "customer";
  return null;
}
function readSide(s: string): "receivable" | "payable" | null {
  const k = s.toLowerCase();
  if (k.includes("receiv") || k.includes("পাওনা")) return "receivable";
  if (k.includes("payab") || k.includes("দেনা")) return "payable";
  return null;
}

export function PartyImporter() {
  const [file, setFile] = useState<string | null>(null);
  const [header, setHeader] = useState<string[]>([]);
  const [data, setData] = useState<unknown[][]>([]);
  const [map, setMap] = useState<Col[]>([]);
  const [defType, setDefType] = useState<"customer" | "supplier">("customer");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [source, setSource] = useState<string | null>(null);
  const [existing, setExisting] = useState<number | null>(null);

  async function onFile(f: File) {
    setError(null);
    setResult(null);
    try {
      const rows = await readRows(f);
      if (rows.length < 2) throw new Error(t("ফাইলে হেডার আর অন্তত একটা সারি থাকতে হবে"));
      const h = rows[0].map((c) => String(c ?? "").trim());
      const used = new Set<Col>();
      setMap(
        h.map((name) => {
          const c = COLS.find((x) => x.aliases.includes(headerKey(name)));
          if (!c || used.has(c.id)) return "";
          used.add(c.id);
          return c.id;
        }),
      );
      setFile(f.name);
      setSource(detectSource(h, "parties"));
      setHeader(h);
      setData(rows.slice(1));
    } catch (e) {
      setFile(null);
      setError(e instanceof Error && e.message.length < 120 ? e.message : t("ফাইল পড়া যায়নি। Excel (.xlsx) বা CSV ফাইল দিন।"));
    }
  }

  const rows: PartyImportRow[] = useMemo(
    () =>
      data.map((r) => {
        const get = (c: Col) => {
          const i = map.indexOf(c);
          return i >= 0 && r[i] !== null && r[i] !== undefined ? String(r[i]).trim() : "";
        };
        let amount = parseMoney(get("amount"));
        let side = readSide(get("side"));
        const type = readType(get("type")) ?? defType;
        if (amount < 0) {
          amount = -amount;
          side = side ?? (type === "customer" ? "payable" : "receivable");
        }
        return { type, name: get("name"), phone: get("phone") || null, email: get("email") || null, category: get("category") || null, address: get("address") || null, amount, side };
      }),
    [data, map, defType],
  );
  const hasName = map.includes("name");
  const issues = useMemo(() => {
    const named = rows.filter((r) => r.name);
    const walkIn = named.filter((r) => isWalkIn(r.name)).length;
    const seen = new Set<string>();
    let dup = 0;
    for (const r of named) {
      if (isWalkIn(r.name)) continue;
      const k = `${r.type}:${r.phone ? String(r.phone).replace(/\D/g, "").slice(-10) : r.name.toLowerCase().replace(/\s+/g, " ")}`;
      if (seen.has(k)) dup++;
      else seen.add(k);
    }
    return {
      noName: rows.length - named.length,
      walkIn,
      dup,
      customers: named.filter((r) => r.type === "customer" && !isWalkIn(r.name)).length,
      suppliers: named.filter((r) => r.type === "supplier" && !isWalkIn(r.name)).length,
      withDue: named.filter((r) => (r.amount ?? 0) > 0 && !isWalkIn(r.name)).length,
    };
  }, [rows]);
  const valid = rows.filter((r) => r.name && !isWalkIn(r.name)).length;

  useEffect(() => {
    setExisting(null);
    if (!hasName || !rows.length) return;
    let live = true;
    const tm = setTimeout(async () => {
      const r = await safe(previewPartiesAction(rows.filter((x) => x.name && !isWalkIn(x.name)).map((x) => ({ type: x.type, name: x.name, phone: x.phone }))));
      if (live && r.ok) setExisting(r.data.existing);
    }, 300);
    return () => {
      live = false;
      clearTimeout(tm);
    };
  }, [rows, hasName]);

  return (
    <div className="max-w-4xl space-y-4">
      <div className="card space-y-2 p-4 text-sm text-slate-600">
        <div className="font-semibold text-slate-900">{t("কীভাবে করবেন")}</div>
        <p>{t("HishabPati বা অন্য সফটওয়্যার থেকে কাস্টমার/সাপ্লায়ারের তালিকা Excel বা CSV-তে নামিয়ে সোজা এখানে দিন, কলাম নিজে থেকে মিলে যাবে। শুধু নাম বাধ্যতামূলক।")}</p>
        <p>{t("আগের বাকির কলাম থাকলে সেটা প্রতিটা পার্টির খাতায় \"আগের বাকি\" হিসেবে বসবে। একই ফোন, আর ফোন না থাকলে একই নাম আগে থেকে থাকলে সেই সারি বাদ যাবে, তাই একই ফাইল আবার দিলেও দুইবার যোগ হবে না।")}</p>
      </div>
      <div className="card p-4">
        <FileDrop
          accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          hint={t("Excel (.xlsx) বা CSV ফাইল")}
          title={t("কাস্টমার/সাপ্লায়ারের ফাইল এখানে টেনে আনুন")}
          fileName={file}
          onFile={onFile}
        />
      </div>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {result && (
        <div className="rounded-lg bg-brand-50 p-3 text-sm whitespace-pre-line text-brand-700">
          {result} <Link href="/parties" className="font-medium underline">{t("তালিকা দেখুন")}</Link>
        </div>
      )}
      {file && (
        <div className="card space-y-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="font-semibold">{file}: {toBn(data.length)}{t("টা সারি")}</div>
              {source && <span className="badge bg-brand-50 text-brand-700">{t("{0}-এর ফাইল চেনা গেছে", source)}</span>}
            </div>
            {!map.includes("type") && (
              <label className="flex items-center gap-2 text-sm">
                {t("সবাই")}
                <select className="input w-auto py-1" value={defType} onChange={(e) => setDefType(e.target.value as "customer")}>
                  <option value="customer">{t("কাস্টমার")}</option>
                  <option value="supplier">{t("সাপ্লায়ার")}</option>
                </select>
              </label>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  {header.map((h, i) => (
                    <th key={i} className="min-w-36 align-top">
                      <div className="mb-1 text-xs text-slate-500">{t("ফাইলে:")} {h || t("(খালি)")}</div>
                      <select className="input py-1 text-sm" value={map[i]} onChange={(e) => setMap((m) => m.map((v, j) => (j === i ? (e.target.value as Col) : v)))}>
                        <option value="">{t("— বাদ দিন —")}</option>
                        {COLS.map((c) => <option key={c.id} value={c.id}>{t(c.label)}</option>)}
                      </select>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.slice(0, 8).map((r, i) => (
                  <tr key={i}>{header.map((_, j) => <td key={j} className={map[j] ? "" : "text-slate-300"}>{String(r[j] ?? "")}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
          {hasName && (
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="font-medium">{t("{0}জন কাস্টমার, {1}জন সাপ্লায়ার", toBn(issues.customers), toBn(issues.suppliers))}</div>
                <div className="text-slate-600">{t("{0}জনের আগের বাকি আছে", toBn(issues.withDue))}</div>
                {existing !== null && existing > 0 && <div className="text-slate-600">{t("{0}জন আগে থেকেই আছে, তাদের বাদ দেওয়া হবে", toBn(existing))}</div>}
              </div>
              {(issues.noName > 0 || issues.walkIn > 0 || issues.dup > 0) && (
                <ul className="space-y-0.5 rounded-lg bg-amber-50 p-3 text-amber-800">
                  {issues.walkIn > 0 && <li>{t("\"Cash Sale\" এর মতো {0}টা সাধারণ খাতা পার্টি নয়, বাদ যাবে", toBn(issues.walkIn))}</li>}
                  {issues.dup > 0 && <li>{t("{0}টা সারি ফাইলে দুইবার আছে, একটাই নেওয়া হবে", toBn(issues.dup))}</li>}
                  {issues.noName > 0 && <li>{t("{0}টা সারিতে নাম নেই, বাদ যাবে", toBn(issues.noName))}</li>}
                </ul>
              )}
            </div>
          )}
          {!hasName && <p className="text-sm text-red-600">{t("কোন কলামে নাম আছে সেটা বেছে দিন।")}</p>}
          <button
            className="btn-primary"
            disabled={!hasName || pending || !valid}
            onClick={() =>
              start(async () => {
                setError(null);
                const r = await safe(importPartiesAction(rows));
                if (!r.ok) return setError(r.error);
                setResult(
                  t("{0}জন যোগ হয়েছে।", toBn(r.data.created)) +
                    (r.data.skipped ? " " + t("{0}টা সারি বাদ গেছে।", toBn(r.data.skipped)) : "") +
                    (r.data.errors.length ? `\n${r.data.errors.slice(0, 10).join("\n")}` : ""),
                );
                setFile(null);
                setSource(null);
                setData([]);
              })
            }
          >
            {pending ? t("ইমপোর্ট হচ্ছে...") : t("{0}জন ইমপোর্ট করুন", toBn(valid))}
          </button>
        </div>
      )}
    </div>
  );
}
