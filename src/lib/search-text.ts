import { normalizeDigits } from "./format";

// সার্চের লেখা ছোট হাতের, বাংলা অঙ্ক ইংরেজিতে, বাড়তি ফাঁকা বাদ। সার্ভার আর ব্রাউজার দুই জায়গাতেই চলে।
export function norm(s: string): string {
  return normalizeDigits(s).toLowerCase().replace(/\s+/g, " ").trim();
}

export function searchWords(q: string): { w: string; compact: string }[] {
  return norm(q)
    .split(" ")
    .filter(Boolean)
    .slice(0, 6)
    .map((w) => ({ w, compact: w.replace(/[\-./]/g, "") }));
}

// প্রতিটা শব্দ যেন কোথাও না কোথাও থাকে (যেকোনো ক্রমে), সার্ভারের searchWhere-এর মতোই
export function matchesAll(searchText: string, words: { w: string; compact: string }[]): boolean {
  return words.every(({ w, compact }) => searchText.includes(w) || (!!compact && compact !== w && searchText.includes(compact)));
}
