import { withLang } from "@/lib/i18n-server";
import { can, canSeeCost, type Action } from "@/lib/permissions";
import { subscriptionState } from "@/lib/plans";
import { PAYMENT_METHODS } from "@/lib/business-types";
import { todayDhaka } from "@/lib/format";
import { appJson } from "@/server/app-api";

const ACTIONS: Action[] = ["sell", "collectDue", "viewProducts", "editProducts", "viewCost", "purchase", "expense", "reports", "editParties", "deleteRecords", "settings", "users", "subscription"];

// অ্যাপ চালু হলে আর সিঙ্কে: কে, কোন দোকান, কী করতে পারে, দোকানের নিয়ম
export const GET = () =>
  withLang(() =>
    appJson(async (ctx) => {
      const s = ctx.shop.settings ?? {};
      const sub = subscriptionState(ctx.shop);
      const methods = s.paymentMethods?.length ? PAYMENT_METHODS.filter((m) => m.id === "cash" || s.paymentMethods!.includes(m.id)) : PAYMENT_METHODS;
      return {
        user: ctx.user,
        role: ctx.role,
        shop: { id: ctx.shop.id, name: ctx.shop.name, phone: ctx.shop.phone, address: ctx.shop.address, businessType: ctx.shop.businessType },
        can: Object.fromEntries(ACTIONS.map((a) => [a, can(ctx.role, a)])),
        seeCost: canSeeCost(ctx.role, s),
        rules: {
          allowBelowCost: !!s.allowBelowCost,
          blockNoStock: !!s.blockNoStock,
          defaultLowStock: s.defaultLowStock ?? null,
        },
        subscription: { status: sub.status },
        paymentMethods: methods.map((m) => ({ id: m.id, label: m.label })),
        today: todayDhaka(),
        serverTime: new Date().toISOString(),
      };
    }),
  );
