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
};

// থার্মাল (৫৮/৮০ মিমি) বা A4 রসিদ
export function Receipt({ r }: { r: ReceiptData }) {
  const size = r.shop.settings.printSize ?? "80mm";
  const thermal = size !== "a4";
  const width = size === "58mm" ? "54mm" : size === "80mm" ? "74mm" : "190mm";
  return (
    <>
      <style>{`
        @page { size: ${thermal ? `${size} auto` : "A4"}; margin: ${thermal ? "2mm" : "12mm"}; }
        @media print { html, body { background: white; } }
      `}</style>
      <div className="mx-auto bg-white text-black" style={{ width, fontSize: thermal ? (size === "58mm" ? "11px" : "12px") : "14px", lineHeight: 1.35 }}>
        <div className="text-center">
          {r.logo && <img src={r.logo} alt="" className="mx-auto mb-1 object-contain" style={{ maxHeight: thermal ? "60px" : "80px", maxWidth: "70%" }} />}
          <div style={{ fontSize: thermal ? "16px" : "22px" }} className="font-bold">{r.shop.name}</div>
          {r.shop.address && <div>{r.shop.address}</div>}
          {r.shop.phone && <div>{t("ফোন:")} {toBn(r.shop.phone)}</div>}
          <div className="mt-1 font-semibold">{r.title} #{toBn(r.number)}</div>
          <div>{dateText(r.date)}, {timeText(r.createdAt)}</div>
        </div>
        {(r.party || r.customerName) && (
          <div className="mt-1 border-t border-dashed border-black pt-1">
            {t("কাস্টমার:")} {r.party?.name ?? r.customerName}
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
        {r.shop.settings.invoiceTerms?.trim() && (
          <div className="mt-2 border-t border-dashed border-black pt-1" style={{ fontSize: thermal ? "10px" : "12px" }}>
            <div className="font-semibold">{t("শর্ত")}</div>
            {r.shop.settings.invoiceTerms
              .split("\n")
              .map((l) => l.trim())
              .filter(Boolean)
              .map((l, k) => <div key={k}>• {l}</div>)}
          </div>
        )}
        {r.shop.settings.showSignature && (
          <div className="mt-8 flex justify-between gap-4" style={{ fontSize: thermal ? "10px" : "12px" }}>
            <div className="flex-1 border-t border-black pt-0.5 text-center">{t("কাস্টমারের স্বাক্ষর")}</div>
            <div className="flex-1 border-t border-black pt-0.5 text-center">{t("দোকানের স্বাক্ষর")}</div>
          </div>
        )}
        <div className="mt-2 border-t border-dashed border-black pt-1 text-center">
          {r.shop.settings.invoiceFooter && <div>{r.shop.settings.invoiceFooter}</div>}
          <div>{t("ধন্যবাদ, আবার আসবেন")}</div>
          <div style={{ fontSize: "9px" }} className="mt-1">NexaStock</div>
        </div>
      </div>
    </>
  );
}
