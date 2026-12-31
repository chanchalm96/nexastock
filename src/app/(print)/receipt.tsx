import { t } from "@/lib/i18n";
import { dateText, qtyText, timeText, tk, toBn } from "@/lib/format";
import type { ShopSettings } from "@/db/schema";

export type ReceiptData = {
  title: string;
  number: number;
  date: string;
  createdAt: Date;
  shop: { name: string; phone: string | null; address: string | null; settings: ShopSettings };
  party?: { name: string; phone: string | null } | null;
  customerName?: string | null;
  items: { name: string; qty: number; unit?: string | null; price: number; discount?: number; total: number }[];
  rows: [string, number, ("bold" | "warn")?][];
  note?: string | null;
  seller?: string | null;
  logo?: string | null;
  size?: PrintSize; // এই প্রিন্টে সেটিংসের মাপের বদলে
  validUntil?: string | null; // কোটেশনে
  quote?: boolean; // কোটেশনে "ধন্যবাদ, আবার আসবেন" না দিয়ে অন্য লেখা
  qr?: { data: string; label: string | null } | null; // দোকানের পেমেন্ট QR
  purchase?: boolean; // কেনার মেমো: "সাপ্লায়ার", শর্ত/স্বাক্ষর/ধন্যবাদ ছাড়া
  sub?: string | null; // তারিখের নিচে ছোট লেখা (যেমন সাপ্লায়ারের মেমো নং)
};

export type PrintSize = "58mm" | "80mm" | "a5" | "a4";
export function printSize(v: string | undefined, fallback?: string): PrintSize {
  const ok = ["58mm", "80mm", "a5", "a4"];
  return (ok.includes(v ?? "") ? v : ok.includes(fallback ?? "") ? fallback : "80mm") as PrintSize;
}

// থার্মাল (৫৮/৮০ মিমি), A5 বা A4 রসিদ
export function Receipt({ r }: { r: ReceiptData }) {
  const size = r.size ?? printSize(r.shop.settings.printSize);
  const thermal = size === "58mm" || size === "80mm";
  const width = size === "58mm" ? "54mm" : size === "80mm" ? "74mm" : size === "a5" ? "130mm" : "190mm";
  const page = thermal ? `${size} auto` : size === "a5" ? "A5" : "A4";
  return (
    <>
      <style>{`
        @page { size: ${page}; margin: ${thermal ? "2mm" : size === "a5" ? "8mm" : "12mm"}; }
        @media print { html, body { background: white; } }
      `}</style>
      <div className="mx-auto bg-white text-black" style={{ width, fontSize: thermal ? (size === "58mm" ? "11px" : "12px") : size === "a5" ? "12.5px" : "14px", lineHeight: 1.35 }}>
        <div className="text-center">
          {r.logo && <img src={r.logo} alt="" className="mx-auto mb-1 object-contain" style={{ maxHeight: thermal ? "60px" : "80px", maxWidth: "70%" }} />}
          <div style={{ fontSize: thermal ? "16px" : "22px" }} className="font-bold">{r.shop.name}</div>
          {r.shop.address && <div>{r.shop.address}</div>}
          {r.shop.phone && <div>{t("ফোন:")} {toBn(r.shop.phone)}</div>}
          <div className="mt-1 font-semibold">{r.title} #{toBn(r.number)}</div>
          <div>{dateText(r.date)}, {timeText(r.createdAt)}</div>
          {r.validUntil && <div>{t("মেয়াদ: {0} পর্যন্ত", dateText(r.validUntil))}</div>}
          {r.sub && <div>{r.sub}</div>}
        </div>
        {(r.party || r.customerName) && (
          <div className="mt-1 border-t border-dashed border-black pt-1">
            {r.purchase ? t("সাপ্লায়ার:") : t("কাস্টমার:")} {r.party?.name ?? r.customerName}
            {r.party?.phone && <> ({toBn(r.party.phone)})</>}
          </div>
        )}
        <table className="mt-1 w-full border-t border-dashed border-black" style={{ borderCollapse: "collapse" }}>
          <thead>
            <tr className="border-b border-dashed border-black text-left">
              <th className="py-0.5 font-semibold">{t("আইটেম")}</th>
              {!thermal && <th className="text-right font-semibold">{t("পরিমাণ")}</th>}
              {!thermal && <th className="text-right font-semibold">{t("দাম")}</th>}
              <th className="text-right font-semibold">{t("টাকা")}</th>
            </tr>
          </thead>
          <tbody>
            {r.items.map((i, k) => (
              <tr key={k} className="align-top">
                <td className="py-0.5">
                  {i.name}
                  {thermal && <div>{qtyText(i.qty)} × {tk(i.price)}{i.discount ? ` - ${tk(i.discount)}` : ""}</div>}
                </td>
                {!thermal && <td className="text-right">{qtyText(i.qty)} {t(i.unit ?? "")}</td>}
                {!thermal && <td className="text-right">{tk(i.price)}</td>}
                <td className="py-0.5 text-right">{tk(i.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-1 border-t border-dashed border-black pt-1" style={thermal ? {} : { width: "45%", marginLeft: "auto" }}>
          {r.rows.map(([label, value, style], k) => (
            <div key={k} className={`flex justify-between ${style === "bold" ? "font-bold" : ""}`} style={style === "bold" ? { fontSize: thermal ? "14px" : "16px" } : {}}>
              <span>{label}</span>
              <span>{tk(value)}</span>
            </div>
          ))}
        </div>
        {r.note && <div className="mt-1">{t("নোট:")} {r.note}</div>}
        {!r.purchase && r.shop.settings.invoiceTerms?.trim() && (
          <div className="mt-2 border-t border-dashed border-black pt-1" style={{ fontSize: thermal ? "10px" : "12px" }}>
            <div className="font-semibold">{t("শর্ত")}</div>
            {r.shop.settings.invoiceTerms
              .split("\n")
              .map((l) => l.trim())
              .filter(Boolean)
              .map((l, k) => <div key={k}>• {l}</div>)}
          </div>
        )}
        {!r.purchase && r.shop.settings.showSignature && (
          <div className="mt-8 flex justify-between gap-4" style={{ fontSize: thermal ? "10px" : "12px" }}>
            <div className="flex-1 border-t border-black pt-0.5 text-center">{t("কাস্টমারের স্বাক্ষর")}</div>
            <div className="flex-1 border-t border-black pt-0.5 text-center">{t("দোকানের স্বাক্ষর")}</div>
          </div>
        )}
        {r.qr && (
          <div className="mt-2 border-t border-dashed border-black pt-1 text-center">
            <div className="font-semibold">{t("স্ক্যান করে পেমেন্ট করুন")}</div>
            <img src={r.qr.data} alt="QR" className="mx-auto mt-1" style={{ width: thermal ? "30mm" : "32mm", imageRendering: "pixelated" }} />
            {r.qr.label && <div>{r.qr.label}</div>}
          </div>
        )}
        <div className="mt-2 border-t border-dashed border-black pt-1 text-center">
          {!r.purchase && r.shop.settings.invoiceFooter && <div>{r.shop.settings.invoiceFooter}</div>}
          {!r.purchase && <div>{r.quote ? t("এটা শুধু দামের হিসাব, বিল নয়।") : t("ধন্যবাদ, আবার আসবেন")}</div>}
          <div style={{ fontSize: "9px" }} className="mt-1">NexaStock</div>
        </div>
      </div>
    </>
  );
}
