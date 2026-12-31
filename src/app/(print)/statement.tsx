import { t, trMap } from "@/lib/i18n";
import { dateText, tk, toBn } from "@/lib/format";

export const LEDGER_KIND: Record<string, string> = trMap({
  opening: "আগের বাকি",
  sale: "বিক্রি",
  sale_return: "মাল ফেরত",
  collection: "বাকি আদায়",
  purchase: "কেনা",
  purchase_return: "কেনা ফেরত",
  supplier_payment: "টাকা দেওয়া",
  order_advance: "অর্ডারের অগ্রিম",
  advance_used: "অগ্রিম কাটা",
  adjust: "সমন্বয়",
});

export type StatementRow = { id: string; date: string; kind: string; note: string | null; amount: number; balance: number };

// পার্টির খাতার হিসাব, A4/A5 কাগজে বা গ্রাহকের ফোনে
export function Statement({
  shop,
  party,
  rows,
  logo,
  from,
  to,
}: {
  shop: { name: string; phone: string | null; address: string | null };
  party: { name: string; phone: string | null; type: string; balance: number };
  rows: StatementRow[];
  logo?: string | null;
  from?: string | null;
  to?: string | null;
}) {
  const isCust = party.type === "customer";
  const inRange = rows.filter((r) => (!from || r.date >= from) && (!to || r.date <= to));
  const before = from ? rows.filter((r) => r.date < from).reduce((s, r) => s + r.amount, 0) : 0;
  const bal = (v: number) => (v >= 0 ? tk(v) : t("দেনা {0}", tk(-v)));
  return (
    <>
      <style>{`@page { size: A4; margin: 12mm; } @media print { html, body { background: white; } }`}</style>
      <div className="mx-auto max-w-[190mm] bg-white p-4 text-black print:p-0" style={{ fontSize: "13px", lineHeight: 1.45 }}>
        <div className="flex items-start justify-between gap-4 border-b border-black pb-2">
          <div>
            <div className="text-xl font-bold">{shop.name}</div>
            {shop.address && <div>{shop.address}</div>}
            {shop.phone && <div>{t("ফোন:")} {toBn(shop.phone)}</div>}
          </div>
          {logo && <img src={logo} alt="" className="max-h-16 max-w-[30%] object-contain" />}
        </div>
        <div className="mt-2 flex flex-wrap justify-between gap-2">
          <div>
            <div className="font-semibold">{t("খাতার হিসাব (স্টেটমেন্ট)")}</div>
            <div>{party.name}{party.phone ? ` · ${toBn(party.phone)}` : ""}</div>
          </div>
          <div className="text-right">
            {(from || to) && <div>{from ? dateText(from) : t("শুরু")} – {to ? dateText(to) : t("আজ")}</div>}
            <div className="font-semibold">{isCust ? t("মোট বাকি") : t("ব্যালান্স")}: {bal(party.balance)}</div>
          </div>
        </div>
        <table className="mt-3 w-full" style={{ borderCollapse: "collapse" }}>
          <thead>
            <tr className="border-y border-black text-left">
              <th className="py-1">{t("তারিখ")}</th>
              <th>{t("বিবরণ")}</th>
              <th className="text-right">{isCust ? t("বাকি বাড়ল") : t("দেনা কমল")}</th>
              <th className="text-right">{isCust ? t("জমা/কমল") : t("দেনা বাড়ল")}</th>
              <th className="text-right">{t("ব্যালান্স")}</th>
            </tr>
          </thead>
          <tbody>
            {from && (
              <tr className="border-b border-slate-300">
                <td className="py-1" colSpan={4}>{t("আগের জের")}</td>
                <td className="text-right">{bal(before)}</td>
              </tr>
            )}
            {inRange.map((e) => (
              <tr key={e.id} className="border-b border-slate-200">
                <td className="whitespace-nowrap py-1">{dateText(e.date)}</td>
                <td>{LEDGER_KIND[e.kind] ?? e.kind}{e.note ? <span className="text-slate-600"> · {e.note}</span> : ""}</td>
                <td className="text-right">{e.amount > 0 ? tk(e.amount) : ""}</td>
                <td className="text-right">{e.amount < 0 ? tk(-e.amount) : ""}</td>
                <td className="text-right">{bal(e.balance)}</td>
              </tr>
            ))}
            {inRange.length === 0 && (
              <tr><td colSpan={5} className="py-3 text-center text-slate-500">{t("এই সময়ে কোনো লেনদেন নেই")}</td></tr>
            )}
          </tbody>
        </table>
        <div className="mt-3 text-right text-base font-semibold">{isCust ? t("মোট বাকি") : t("ব্যালান্স")}: {bal(party.balance)}</div>
      </div>
    </>
  );
}
