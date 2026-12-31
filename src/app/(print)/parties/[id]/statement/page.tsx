import { t } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { requireCtx } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getParty, partyStatement } from "@/server/parties";
import { getLogo } from "@/server/logo";
import { isDate, isUuid } from "@/server/ledger";
import { PrintButton } from "@/components/print-button";
import { Statement } from "../../../statement";

export default async function PrintStatement({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; to?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const ctx = await requireCtx("editParties");
  if (!isUuid(id)) notFound();
  const p = await getParty(ctx.shop.id, id);
  if (!p || (p.type === "supplier" && !can(ctx.role, "purchase"))) notFound();
  const [rows, logo] = await Promise.all([partyStatement(ctx.shop.id, id), getLogo(ctx.shop.id)]);
  return (
    <main className="min-h-dvh bg-slate-100 py-6 print:bg-white print:py-0">
      <form className="no-print mx-auto mb-4 flex max-w-[190mm] flex-wrap items-end justify-center gap-2 text-sm">
        <label>{t("থেকে")}<input type="date" name="from" defaultValue={sp.from} className="input ml-1 w-auto" /></label>
        <label>{t("পর্যন্ত")}<input type="date" name="to" defaultValue={sp.to} className="input ml-1 w-auto" /></label>
        <button className="btn-secondary">{t("দেখুন")}</button>
        <PrintButton label={t("🖨 প্রিন্ট / PDF")} />
      </form>
      <Statement shop={ctx.shop} party={p} rows={rows} logo={logo} from={isDate(sp.from) ? sp.from : null} to={isDate(sp.to) ? sp.to : null} />
    </main>
  );
}
