import { withLang } from "@/lib/i18n-server";
import { can } from "@/lib/permissions";
import { todayDhaka } from "@/lib/format";
import { isDate } from "@/server/ledger";
import { periodSummary } from "@/server/dashboard";
import { balances } from "@/server/cash";
import { appJson } from "@/server/app-api";

// অ্যাপের হোম: আজ আর এই মাসের হিসাব, হাতে কত টাকা (শুধু যারা রিপোর্ট দেখে)
async function handleGET(req: Request) {
  const sp = new URL(req.url).searchParams;
  return appJson(async (ctx) => {
    if (!can(ctx.role, "reports")) return null;
    const today = todayDhaka();
    const from = isDate(sp.get("from")) ? sp.get("from")! : today.slice(0, 8) + "01";
    const to = isDate(sp.get("to")) ? sp.get("to")! : today;
    const [day, period, bal] = await Promise.all([periodSummary(ctx.shop.id, today, today), periodSummary(ctx.shop.id, from, to), balances(ctx.shop.id)]);
    return { today: day, period: { from, to, ...period }, balances: bal };
  });
}

export const GET = (req: Request) => withLang(() => handleGET(req));
