// টাকা, সংখ্যা ও তারিখ দেখানো/পড়ার ছোট ফাংশন। ক্লায়েন্ট ও সার্ভার দুই জায়গাতেই চলে।

import { curLang } from "./i18n";

const BN = "০১২৩৪৫৬৭৮৯";

// বাংলা অঙ্কে দেখানো (ইংরেজি ভাষা বাছলে ইংরেজি অঙ্কই থাকে)
export function toBn(input: string | number): string {
  if (curLang() === "en") return String(input);
  return String(input).replace(/[0-9]/g, (d) => BN[Number(d)]);
}

// বাংলা অঙ্ক থাকলে ইংরেজিতে বদলে নেয় (ইনপুটে দুইরকমই লেখা যায়)
export function normalizeDigits(input: string): string {
  return input.replace(/[০-৯]/g, (d) => String(BN.indexOf(d)));
}

// "১২৫.৫" বা "125.50" -> 12550 পয়সা। খালি বা ভুল হলে 0।
export function parseMoney(input: string | number | null | undefined): number {
  if (input === null || input === undefined) return 0;
  const s = normalizeDigits(String(input)).replace(/[,\s৳]/g, "");
  if (!s) return 0;
  const n = Number(s);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

export function parseQty(input: string | number | null | undefined): number {
  if (input === null || input === undefined) return 0;
  const n = Number(normalizeDigits(String(input)).replace(/[,\s]/g, ""));
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 1000) / 1000;
}

// 12550 -> "১২৫.৫০" (bn) ; দশমিক .00 হলে বাদ দেয়
export function money(poisha: number, opts: { bn?: boolean; sign?: boolean } = {}): string {
  const bn = opts.bn ?? true;
  const neg = poisha < 0;
  const abs = Math.abs(Math.round(poisha));
  const taka = Math.floor(abs / 100);
  const ps = abs % 100;
  // বাংলাদেশি ধাঁচে কমা: ১২,৩৪,৫৬৭
  const t = String(taka);
  let grouped = t;
  if (t.length > 3) {
    const last3 = t.slice(-3);
    const rest = t.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
    grouped = `${rest},${last3}`;
  }
  let out = ps ? `${grouped}.${String(ps).padStart(2, "0")}` : grouped;
  if (neg) out = `-${out}`;
  else if (opts.sign && poisha > 0) out = `+${out}`;
  return bn ? toBn(out) : out;
}

export function tk(poisha: number, bn = true): string {
  return `৳${money(poisha, { bn })}`;
}

// ফর্মের ইনপুটে দেখানোর জন্য (ইংরেজি অঙ্ক, কমা ছাড়া)
export function moneyInput(poisha: number): string {
  if (!poisha) return "";
  return (poisha / 100).toString();
}

export function qtyText(q: number, bn = true): string {
  const s = Number.isInteger(q) ? String(q) : String(Math.round(q * 1000) / 1000);
  return bn ? toBn(s) : s;
}

// বাংলাদেশ সময় অনুযায়ী আজকের তারিখ "YYYY-MM-DD"
export function todayDhaka(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(d);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function monthStart(isoDate: string): string {
  return `${isoDate.slice(0, 8)}01`;
}

const MONTHS = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2026-12-22" -> "২২ ডিসেম্বর ২০২৬"
export function dateText(iso: string | null | undefined): string {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  if (curLang() === "en") return `${Number(d)} ${MONTHS_EN[Number(m) - 1]} ${y}`;
  return `${toBn(Number(d))} ${MONTHS[Number(m) - 1]} ${toBn(y)}`;
}

export function timeText(ts: Date | string): string {
  const d = typeof ts === "string" ? new Date(ts) : ts;
  const s = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d);
  return toBn(s.replace("am", "AM").replace("pm", "PM"));
}

// বাংলাদেশি মোবাইল নম্বর: 01XXXXXXXXX (১১ অঙ্ক)। +88 থাকলে বাদ দেয়।
export function normalizePhone(input: string): string | null {
  let s = normalizeDigits(input).replace(/[\s-]/g, "");
  if (s.startsWith("+88")) s = s.slice(3);
  else if (s.startsWith("88") && s.length === 13) s = s.slice(2);
  return /^01[3-9]\d{8}$/.test(s) ? s : null;
}
