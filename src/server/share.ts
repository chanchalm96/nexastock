// গ্রাহকের কাছে পাঠানোর লিংক (রসিদ, খাতার হিসাব) আর WhatsApp বার্তার লেখা।
// লিংকে লগইন লাগে না, তাই আইডির সাথে গোপন চাবি দিয়ে বানানো সই থাকে; সই ছাড়া বা ভুল সইয়ে পাতা খোলে না।
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { t } from "@/lib/i18n";
import { dateText, tk, toBn } from "@/lib/format";
import { isUuid } from "./ledger";

export type LinkKind = "r" | "s"; // r = বিক্রির রসিদ, s = পার্টির খাতার হিসাব

function secret(): string {
  // আলাদা চাবি না দিলে ডাটাবেসের ঠিকানা থেকে বানানো (সার্ভারের বাইরে কেউ জানে না)
  return process.env.LINK_SECRET || createHash("sha256").update("nexastock-link:" + (process.env.DATABASE_URL ?? "")).digest("hex");
}

function sign(kind: LinkKind, id: string): string {
  return createHmac("sha256", secret()).update(`${kind}:${id}`).digest("base64url").slice(0, 22);
}

export function linkToken(kind: LinkKind, id: string): string {
  return `${id}.${sign(kind, id)}`;
}

export function readToken(kind: LinkKind, token: string): string | null {
  const [id, sig] = decodeURIComponent(token ?? "").split(".");
  if (!isUuid(id) || !sig) return null;
  const want = Buffer.from(sign(kind, id));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got) ? id : null;
}

// এই সাইটের ঠিকানা (https://nexastock.com), রিকোয়েস্টের হোস্ট থেকে
export async function siteOrigin(): Promise<string> {
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    if (host) {
      const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
      return `${proto.split(",")[0]}://${host.split(",")[0]}`;
    }
  } catch {
    // রিকোয়েস্টের বাইরে (টেস্ট)
  }
  return process.env.SITE_URL || "https://nexastock.com";
}

export async function shareUrl(kind: LinkKind, id: string): Promise<string> {
  return `${await siteOrigin()}/${kind}/${linkToken(kind, id)}`;
}

type ShopLite = { name: string; phone?: string | null };

// বিক্রির পর কাস্টমারকে পাঠানোর বার্তা
export function saleShareText(o: {
  shop: ShopLite;
  invoiceNo: number;
  date: string;
  partyName?: string | null;
  items: { name: string; qty: number; total: number }[];
  total: number;
  paid: number;
  due: number;
  balance?: number | null; // আগের সহ মোট পাওনা
  url: string;
}): string {
  const lines: string[] = [];
  lines.push(t("{0} থেকে ইনভয়েস #{1}", o.shop.name, toBn(o.invoiceNo)));
  lines.push(t("তারিখ: {0}", dateText(o.date)));
  if (o.partyName) lines.push(t("কাস্টমার: {0}", o.partyName));
  lines.push("");
  const shown = o.items.slice(0, 12);
  for (const i of shown) lines.push(`• ${i.name} × ${toBn(i.qty)} = ${tk(i.total)}`);
  if (o.items.length > shown.length) lines.push(t("…আরও {0}টা আইটেম", toBn(o.items.length - shown.length)));
  lines.push("");
  lines.push(t("সর্বমোট: {0}", tk(o.total)));
  if (o.paid) lines.push(t("জমা: {0}", tk(o.paid)));
  if (o.due) lines.push(t("এই বিলে বাকি: {0}", tk(o.due)));
  if (o.balance && o.balance > 0 && o.balance !== o.due) lines.push(t("আগের সহ মোট বাকি: {0}", tk(o.balance)));
  lines.push("");
  lines.push(t("রসিদ দেখুন: {0}", o.url));
  lines.push(t("ধন্যবাদ, আবার আসবেন।"));
  if (o.shop.phone) lines.push(t("ফোন: {0}", toBn(o.shop.phone)));
  return lines.join("\n");
}

// বাকির তাগাদা (ভদ্র ভাষায়) বা সাপ্লায়ারকে হিসাব পাঠানো
export function dueShareText(o: { shop: ShopLite; partyName: string; balance: number; type: "customer" | "supplier"; url: string }): string {
  const lines: string[] = [];
  if (o.type === "customer" && o.balance > 0) {
    lines.push(t("আসসালামু আলাইকুম {0},", o.partyName));
    lines.push(t("{0}-এ আপনার মোট বাকি {1}।", o.shop.name, tk(o.balance)));
    lines.push(t("সুবিধামতো সময়ে পরিশোধ করলে খুশি হব।"));
  } else {
    lines.push(t("আসসালামু আলাইকুম {0},", o.partyName));
    lines.push(o.balance < 0 ? t("{0}-এর হিসাবে আপনার পাওনা {1}।", o.shop.name, tk(-o.balance)) : t("{0}-এর সাথে আপনার হিসাব নিচের লিংকে।", o.shop.name));
  }
  lines.push(t("পুরো হিসাব দেখুন: {0}", o.url));
  if (o.shop.phone) lines.push(t("ফোন: {0}", toBn(o.shop.phone)));
  lines.push(t("ধন্যবাদ।"));
  return lines.join("\n");
}
