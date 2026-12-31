// WhatsApp-এ পাঠানো: wa.me লিংক (ফ্রি, দোকানদারের নিজের ফোন/WhatsApp থেকে যায়; কোনো API বা খরচ নেই)
import { normalizeDigits } from "./format";

// বাংলাদেশি নম্বরকে WhatsApp-এর আকারে (8801XXXXXXXXX); না চিনলে null
export function waNumber(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let d = normalizeDigits(phone).replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (/^01[3-9]\d{8}$/.test(d)) return "88" + d;
  if (/^8801[3-9]\d{8}$/.test(d)) return d;
  if (/^1[3-9]\d{8}$/.test(d)) return "880" + d;
  return null;
}

// নম্বর না থাকলে WhatsApp নিজে কাকে পাঠাবে জিজ্ঞেস করে
export function waLink(phone: string | null | undefined, text: string): string {
  const n = waNumber(phone);
  return `https://wa.me/${n ?? ""}?text=${encodeURIComponent(text)}`;
}
