import { withLang } from "@/lib/i18n-server";
import { can, canSeeCost, type Action } from "@/lib/permissions";
import { todayDhaka } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Ctx } from "@/lib/auth";
import { actionCtx } from "@/lib/auth";
import { appJson } from "@/server/app-api";
import { ActionError } from "@/server/errors";
import { isDate, isUuid } from "@/server/ledger";
import { shopDashboard, periodSummary } from "@/server/dashboard";
import { profitLoss, dayBook } from "@/server/reports";
import { reportTable, isTableReport, TABLE_REPORTS } from "@/server/report-tables";
import { balances, adjustCash, recentAdjustments } from "@/server/cash";
import { getSale, editSale, voidSale, canEditSale, type SaleInput } from "@/server/sales";
import { listPurchases, getPurchase, voidPurchase, canEditPurchase } from "@/server/purchases";
import { db, schema } from "@/db";
import { and, eq, inArray } from "drizzle-orm";
import { listReturns, getReturn } from "@/server/returns";
import { listPurchaseReturns } from "@/server/purchase-returns";
import { voidExpense, addExpenseCategory } from "@/server/expenses";
import { getProduct, stockHistory, createProduct, updateProduct, adjustStock, setProductActive, getCategories, getFields, type ProductInput } from "@/server/products";
import { getParty, updateParty, createParty, type PartyInput } from "@/server/parties";
import { listQuotations, getQuotation, cancelQuotation } from "@/server/quotations";
import { listOrders, getOrder, cancelOrder } from "@/server/orders";
import { subscriptionPayments, listMembers, addMember, updateMember, resetMemberPassword, changeOwnPassword } from "@/server/users";
import { createRecoveryCode, hasRecoveryCode } from "@/server/recovery";
import { setLogo, logoVersion } from "@/server/logo";
import { saveAliases } from "@/server/product-match";
import * as productsSrv from "@/server/products";
import type { Role } from "@/db/schema";
import { readRowsFrom } from "@/lib/sheet-read";
import { detectSource, isWalkIn } from "@/lib/import-sources";
import { autoMapProducts, autoMapParties, productRows, productIssues, partyRows, partyIssues, PARTY_COLS, type ProductTarget, type PartyCol } from "@/lib/import-map";
import { BASE_COLUMNS } from "@/lib/product-columns";
import { previewProductImport, importProducts } from "@/server/products";
import { previewPartyImport, importParties } from "@/server/parties";
import { PLANS, TRIAL_DAYS, planById, subscriptionState } from "@/lib/plans";
import { updateShop } from "@/server/settings";
import { PAYMENT_METHODS } from "@/lib/business-types";
import { recordCashCount, recentCashCounts } from "@/server/cash";
import { setPromiseDate } from "@/server/parties";
import { listActivity } from "@/server/activity";
import { expiringProducts, restockList, topProductIds } from "@/server/restock";
import { getQr, setQr } from "@/server/qr";
import { setupSteps } from "@/server/onboarding";
import { dailyShareText, dueShareText, saleShareText, shareUrl } from "@/server/share";
import { waLink } from "@/lib/wa";

// Android অ্যাপের বাকি সব কাজ এক জায়গায়: POST /api/app/op/<নাম>, শরীরে JSON।
// প্রতিটা কাজ ওয়েবের সার্ভার অ্যাকশনের একই অনুমতি আর একই সার্ভার ফাংশন ব্যবহার করে।

type B = Record<string, unknown>;
type Op = { act?: Action; write?: boolean; fn: (ctx: Ctx, b: B) => Promise<unknown> };

const actor = (c: Ctx) => ({ shopId: c.shop.id, userId: c.user.id });
const str = (v: unknown) => (typeof v === "string" ? v : undefined);
const id = (v: unknown, msg = "পাওয়া যায়নি") => {
  if (!isUuid(v)) throw new ActionError(t(msg));
  return v as string;
};
const range = (b: B) => {
  const today = todayDhaka();
  const from = isDate(b.from) ? (b.from as string) : today.slice(0, 8) + "01";
  const to = isDate(b.to) ? (b.to as string) : today;
  return { from, to };
};
const need = async (a: Action, write = false) => actionCtx(a, { write });

const OPS: Record<string, Op> = {
  // ---------- ড্যাশবোর্ড আর রিপোর্ট ----------
  dashboard: {
    fn: async (c, b) => {
      const reports = can(c.role, "reports");
      const d = await shopDashboard(c.shop.id, 7);
      const { from, to } = range(b);
      const period = reports ? await periodSummary(c.shop.id, from, to) : null;
      return {
        reports,
        today: { total: d.today.total, count: d.today.count, change: d.today.change },
        month: reports ? { total: d.month.total, count: d.month.count, change: d.month.change, profit: d.month.profit } : { total: d.month.total, count: d.month.count, change: d.month.change, profit: null },
        balances: reports ? d.balances : {},
        parties: d.parties,
        series: reports ? d.series : [],
        stock: canSeeCost(c.role, c.shop.settings) ? d.stock : { ...d.stock, value: null },
        low: d.low,
        recent: d.recent,
        topDue: d.topDue,
        top: reports ? d.top : [],
        period: period ? { from, to, ...period } : null,
      };
    },
  },
  reportList: { act: "reports", fn: async () => Object.entries(TABLE_REPORTS).map(([k, v]) => ({ kind: k, title: t(v) })) },
  report: {
    act: "reports",
    fn: async (c, b) => {
      const kind = str(b.kind);
      if (!isTableReport(kind)) throw new ActionError(t("রিপোর্ট পাওয়া যায়নি"));
      const { from, to } = range(b);
      const r = await reportTable(c.shop.id, kind, from, to);
      return { title: r.title, columns: r.columns, rows: r.rows.map((x) => ({ cells: x.cells.map(String), strong: !!x.strong })), total: r.total?.map(String) ?? null, from, to };
    },
  },
  profitLoss: { act: "reports", fn: async (c, b) => { const { from, to } = range(b); return { from, to, ...(await profitLoss(c.shop.id, from, to)) }; } },
  dayBook: {
    act: "reports",
    fn: async (c, b) => {
      const d = await dayBook(c.shop.id, isDate(b.date) ? (b.date as string) : todayDhaka());
      return {
        date: d.date,
        perMethod: d.perMethod,
        sales: d.sales,
        purchases: d.purchases,
        entries: d.entries.map((e) => ({ id: e.id, kind: e.kind, method: e.method, direction: e.direction, amount: e.amount, party: e.party, ref: e.ref, note: e.note, createdAt: e.createdAt })),
      };
    },
  },

  // ---------- টাকা ----------
  cash: { act: "reports", fn: async (c) => ({ balances: await balances(c.shop.id), recent: (await recentAdjustments(c.shop.id, 30)).map((r) => ({ id: r.id, date: r.date, method: r.method, direction: r.direction, amount: r.amount, note: r.note })) }) },
  cashAdjust: { act: "reports", write: true, fn: async (c, b) => { await adjustCash(actor(c), { method: str(b.method), direction: b.direction as "in" | "out", amount: Number(b.amount), note: str(b.note), date: str(b.date) }); return null; } },

  // ---------- বিক্রি ----------
  saleEditable: {
    fn: async (c, b) => {
      const s = await getSale(c.shop.id, id(b.id));
      if (!s) throw new ActionError(t("বিক্রি পাওয়া যায়নি"));
      return {
        canEdit: can(c.role, "deleteRecords") && canEditSale(s.sale),
        canVoid: can(c.role, "deleteRecords") && !s.sale.voidedAt && s.sale.returnedTotal === 0,
        items: s.items.map((i) => ({ saleItemId: i.id, productId: i.productId, name: i.name, unit: i.unit, qty: i.qty, price: i.price, discount: i.discount, total: i.total, returnedQty: i.returnedQty ?? 0 })),
        partyId: s.sale.partyId,
        discount: s.sale.discount,
        deliveryFee: s.sale.deliveryFee,
        total: s.sale.total,
        payments: s.payments.map((p) => ({ method: p.method, amount: p.amount })),
        note: s.sale.note,
        date: s.sale.date,
        customerName: s.sale.customerName,
      };
    },
  },
  saleEdit: {
    act: "deleteRecords",
    write: true,
    fn: async (c, b) => {
      const input = b.input as SaleInput;
      if (!can(c.role, "viewCost")) input.date = undefined;
      const r = await editSale(actor(c), id(b.id, "বিক্রি পাওয়া যায়নি"), input);
      return { id: r.sale.id, invoiceNo: r.sale.invoiceNo, total: r.sale.total, due: r.sale.due };
    },
  },
  saleVoid: { act: "deleteRecords", write: false, fn: async (c, b) => { await voidSale(actor(c), id(b.id, "বিক্রি পাওয়া যায়নি")); return null; } },

  // ---------- ফেরত ----------
  returns: {
    act: "sell",
    fn: async (c, b) => {
      const { from, to } = range(b);
      const rows = await listReturns(c.shop.id, { from, to, limit: 100 });
      return rows.map((r) => ({ id: r.ret.id, no: r.ret.returnNo, date: r.ret.date, party: r.party, invoiceNo: r.invoiceNo, total: r.ret.total, refund: r.ret.refund }));
    },
  },
  returnGet: {
    act: "sell",
    fn: async (c, b) => {
      const r = await getReturn(c.shop.id, id(b.id));
      if (!r) throw new ActionError(t("পাওয়া যায়নি"));
      return { id: r.ret.id, no: r.ret.returnNo, date: r.ret.date, party: r.party, invoiceNo: r.invoiceNo, total: r.ret.total, refund: r.ret.refund, note: r.ret.note, items: r.items.map((i) => ({ name: i.name, qty: i.qty, price: i.price, total: i.total })) };
    },
  },

  // ---------- কেনা ----------
  purchases: {
    act: "purchase",
    fn: async (c, b) => {
      const { from, to } = range(b);
      const r = await listPurchases(c.shop.id, { from, to, q: str(b.q), limit: 100, offset: Number(b.offset) || 0 });
      return { count: r.count, total: r.total, due: r.due, items: r.rows.map((x) => ({ id: x.pur.id, no: x.pur.billNo, date: x.pur.date, party: x.party, total: x.pur.total, paid: x.pur.paid, due: x.pur.due, voided: !!x.pur.voidedAt })) };
    },
  },
  purchaseGet: {
    act: "purchase",
    fn: async (c, b) => {
      const p = await getPurchase(c.shop.id, id(b.id));
      if (!p) throw new ActionError(t("পাওয়া যায়নি"));
      const ids = p.items.map((i) => i.productId).filter((x): x is string => !!x);
      const units = new Map((ids.length ? await db.select({ id: schema.products.id, unit: schema.products.unit }).from(schema.products).where(and(eq(schema.products.shopId, c.shop.id), inArray(schema.products.id, ids))) : []).map((r) => [r.id, r.unit]));
      return {
        id: p.pur.id, no: p.pur.billNo, date: p.pur.date, party: { id: p.party.id, name: p.party.name, phone: p.party.phone, balance: p.party.balance },
        supplierBillNo: p.pur.supplierBillNo, subtotal: p.pur.subtotal, discount: p.pur.discount, total: p.pur.total, paid: p.pur.paid, due: p.pur.due,
        note: p.pur.note, voided: !!p.pur.voidedAt, canVoid: can(c.role, "deleteRecords") && !p.pur.voidedAt,
        canEdit: can(c.role, "deleteRecords") && !p.pur.voidedAt && canEditPurchase(p.pur),
        createdAt: p.pur.createdAt, by: p.by ?? null,
        items: p.items.map((i) => ({ productId: i.productId, name: i.name, qty: i.qty, price: i.price, salePrice: i.salePrice, total: i.total, unit: (i.productId && units.get(i.productId)) || null })),
        payments: p.payments.filter((x) => x.direction === "out").map((x) => ({ method: x.method, amount: x.amount })),
      };
    },
  },
  purchaseVoid: { act: "deleteRecords", fn: async (c, b) => { await voidPurchase(actor(c), id(b.id)); return null; } },
  purchaseReturns: {
    act: "purchase",
    fn: async (c, b) => {
      const { from, to } = range(b);
      const r = await listPurchaseReturns(c.shop.id, { from, to, limit: 100 });
      return r.rows.map((x) => ({ id: x.ret.id, no: x.ret.returnNo, date: x.ret.date, party: x.party, total: x.ret.total, refund: x.ret.refund }));
    },
  },

  // ---------- খরচ ----------
  expenseVoid: { act: "deleteRecords", fn: async (c, b) => { await voidExpense(actor(c), id(b.id)); return null; } },
  expenseCategoryAdd: { act: "expense", fn: async (c, b) => { const x = await addExpenseCategory(actor(c), String(b.name ?? "")); return { id: x.id, name: x.name }; } },

  // ---------- প্রোডাক্ট ----------
  productSetup: {
    act: "viewProducts",
    fn: async (c) => {
      const [cats, fields] = await Promise.all([getCategories(c.shop.id), getFields(c.shop.id)]);
      return {
        categories: cats.map((x) => ({ id: x.id, name: x.name })),
        fields: fields.filter((f) => f.active).map((f) => ({ key: f.key, label: f.label, type: f.type, options: f.options ?? [] })),
        canEdit: can(c.role, "editProducts"),
      };
    },
  },
  productGet: {
    act: "viewProducts",
    fn: async (c, b) => {
      const p = await getProduct(c.shop.id, id(b.id));
      if (!p) throw new ActionError(t("পাওয়া যায়নি"));
      const cost = canSeeCost(c.role, c.shop.settings);
      const moves = await stockHistory(c.shop.id, p.id, 30);
      return {
        id: p.id, name: p.name, code: p.code, categoryId: p.categoryId, unit: p.unit, salePrice: p.salePrice, wholesalePrice: p.wholesalePrice, mrp: p.mrp,
        purchasePrice: cost ? p.purchasePrice : null, avgCost: cost ? p.avgCost : null, stock: p.stock, lowStock: p.lowStock, isService: p.isService, active: p.active,
        discount: p.discount, discountPct: p.discountPct, attributes: p.attributes,
        moves: moves.map((m) => ({ id: m.id, kind: m.kind, qty: m.qty, note: m.note, createdAt: m.createdAt })),
      };
    },
  },
  productSave: {
    act: "editProducts",
    write: true,
    fn: async (c, b) => {
      const input = b.input as ProductInput;
      const p = isUuid(b.id) ? await updateProduct(actor(c), b.id as string, input) : await createProduct(actor(c), input);
      return { id: p.id };
    },
  },
  productAdjust: { act: "editProducts", write: true, fn: async (c, b) => { await adjustStock(actor(c), id(b.id), Number(b.stock), String(b.note ?? "")); return null; } },
  productActive: { act: "editProducts", fn: async (c, b) => { await setProductActive(actor(c), id(b.id), !!b.active); return null; } },

  // ---------- পার্টি ----------
  partyGet: {
    fn: async (c, b) => {
      const p = await getParty(c.shop.id, id(b.id));
      if (!p || (p.type === "supplier" && !can(c.role, "purchase"))) throw new ActionError(t("পার্টি পাওয়া যায়নি"));
      return { id: p.id, type: p.type, name: p.name, phone: p.phone, address: p.address, email: p.email, category: p.category, balance: p.balance };
    },
  },
  partySave: {
    write: true,
    fn: async (c, b) => {
      const input = b.input as PartyInput;
      if (isUuid(b.id)) {
        await need("editParties", true);
        const p = await updateParty(actor(c), b.id as string, { type: input.type, name: input.name, phone: input.phone, address: input.address, email: input.email, category: input.category });
        return { id: p.id, type: p.type, name: p.name, phone: p.phone, address: p.address, category: p.category, balance: p.balance, s: p.searchText };
      }
      await need(input.type === "supplier" ? "purchase" : "editParties", true);
      const p = await createParty(actor(c), input);
      return { id: p.id, type: p.type, name: p.name, phone: p.phone, address: p.address, category: p.category, balance: p.balance, s: p.searchText };
    },
  },

  // ---------- কোটেশন আর অর্ডার ----------
  quotations: {
    act: "sell",
    fn: async (c, b) => {
      const r = await listQuotations(c.shop.id, { q: str(b.q), status: str(b.status), limit: 100 });
      return r.rows.map((x) => ({ id: x.quotation.id, no: x.quotation.quoteNo, date: x.quotation.date, party: x.party ?? x.quotation.customerName, total: x.quotation.total, status: x.quotation.status }));
    },
  },
  quotationGet: {
    act: "sell",
    fn: async (c, b) => {
      const q = await getQuotation(c.shop.id, id(b.id));
      if (!q) throw new ActionError(t("পাওয়া যায়নি"));
      return {
        id: q.quotation.id, no: q.quotation.quoteNo, date: q.quotation.date, party: q.party ? { id: q.party.id, name: q.party.name } : null, customerName: q.quotation.customerName,
        status: q.quotation.status, subtotal: q.quotation.subtotal, discount: q.quotation.discount, deliveryFee: q.quotation.deliveryFee, total: q.quotation.total, note: q.quotation.note, saleNo: q.saleNo,
        items: q.items.map((i) => ({ productId: i.item.productId, name: i.item.name, unit: i.item.unit, qty: i.item.qty, price: i.item.price, discount: i.item.discount, total: i.item.total })),
      };
    },
  },
  quotationCancel: { act: "sell", fn: async (c, b) => { await cancelQuotation(actor(c), id(b.id)); return null; } },
  orders: {
    fn: async (c, b) => {
      const kind = b.kind === "purchase" ? "purchase" : "sale";
      await need(kind === "purchase" ? "purchase" : "sell");
      const r = await listOrders(c.shop.id, kind, { q: str(b.q), status: str(b.status), limit: 100 });
      return r.rows.map((x) => ({ id: x.order.id, no: x.order.orderNo, date: x.order.date, party: x.party ?? x.order.customerName, total: x.order.total, advance: x.order.advance, status: x.order.status }));
    },
  },
  orderGet: {
    fn: async (c, b) => {
      const o = await getOrder(c.shop.id, id(b.id));
      if (!o) throw new ActionError(t("পাওয়া যায়নি"));
      await need(o.order.kind === "purchase" ? "purchase" : "sell");
      return {
        id: o.order.id, kind: o.order.kind, no: o.order.orderNo, date: o.order.date, party: o.party ? { id: o.party.id, name: o.party.name } : null, status: o.order.status,
        total: o.order.total, advance: o.order.advance, advanceLeft: o.advanceLeft, note: o.order.note, dueDate: o.order.dueDate,
        items: o.items.map((i) => ({ productId: i.item.productId, name: i.item.name, unit: i.item.unit, qty: i.item.qty, doneQty: i.item.doneQty, price: i.item.price, total: i.item.total })),
        links: o.links.map((l) => ({ id: l.id, no: l.no, date: l.date, total: l.total, voided: !!l.voided })),
      };
    },
  },
  orderCancel: {
    fn: async (c, b) => {
      const o = await getOrder(c.shop.id, id(b.id));
      if (!o) throw new ActionError(t("পাওয়া যায়নি"));
      await need(o.order.kind === "purchase" ? "purchase" : "sell");
      await cancelOrder(actor(c), o.order.id, str(b.refundMethod) ? { method: b.refundMethod as string } : null);
      return null;
    },
  },

  // ---------- দোকান ----------
  shop: {
    fn: async (c) => ({
      name: c.shop.name, phone: c.shop.phone, address: c.shop.address, settings: { ...c.shop.settings, logoCrop: undefined },
      canEdit: can(c.role, "settings"), isOwner: c.role === "owner", methods: PAYMENT_METHODS,
    }),
  },
  shopSave: {
    act: "settings",
    fn: async (c, b) => {
      const settings = { ...c.shop.settings, ...((b.settings as object) ?? {}) } as typeof c.shop.settings;
      if (c.role !== "owner") {
        settings.allowBelowCost = c.shop.settings.allowBelowCost;
        settings.staffSeeCost = c.shop.settings.staffSeeCost;
        settings.blockNoStock = c.shop.settings.blockNoStock;
      }
      await updateShop(actor(c), { name: String(b.name ?? c.shop.name), phone: str(b.phone) ?? c.shop.phone ?? undefined, address: str(b.address) ?? c.shop.address ?? undefined, settings });
      return null;
    },
  },
  members: { act: "users", fn: async (c) => (await listMembers(c.shop.id)).map((m) => ({ userId: m.userId, name: m.name, phone: m.phone, role: m.role, active: m.active })) },
  memberAdd: {
    act: "users",
    write: true,
    fn: async (c, b) => {
      const role = (["owner", "manager", "staff"].includes(String(b.role)) ? b.role : "staff") as Role;
      const r = await addMember(actor(c), { name: String(b.name ?? ""), phone: String(b.phone ?? ""), password: String(b.password ?? ""), role });
      return { existing: r.existing };
    },
  },
  memberUpdate: {
    act: "users",
    fn: async (c, b) => {
      const input: { role?: Role; active?: boolean } = {};
      if (["owner", "manager", "staff"].includes(String(b.role))) input.role = b.role as Role;
      if (typeof b.active === "boolean") input.active = b.active;
      await updateMember(actor(c), id(b.userId), input);
      return null;
    },
  },
  memberPassword: { act: "users", fn: async (c, b) => { await resetMemberPassword(actor(c), id(b.userId), String(b.password ?? "")); return null; } },

  // ---------- Excel/CSV ইমপোর্ট (ওয়েবের একই কলাম মেলানো আর নিয়ম) ----------
  // ফোন ফাইল পাঠায় (base64); প্রথমে preview: কলাম, নিজে মেলানো, সমস্যা, আগে থেকে থাকা; তারপর run ৫০০ সারি করে
  importPreview: { fn: async (c, b) => importStep(c, b, false) },
  importRun: { write: true, fn: async (c, b) => importStep(c, b, true) },

  // ---------- সাবস্ক্রিপশন (দেখা) ----------
  subscription: {
    act: "subscription",
    fn: async (c) => {
      const [pays, members] = await Promise.all([subscriptionPayments(c.shop.id), listMembers(c.shop.id)]);
      const sub = subscriptionState(c.shop);
      return {
        status: sub.status, endsAt: sub.endsAt ? todayDhaka(sub.endsAt) : null, daysLeft: sub.daysLeft,
        plan: planById(c.shop.plan)?.label ?? null, users: members.filter((m) => m.active).length,
        plans: PLANS.map((p) => ({ id: p.id, label: p.label, monthly: p.monthly, maxUsers: p.maxUsers })),
        trialDays: TRIAL_DAYS, support: process.env.SUPPORT_PHONE ?? null,
        payments: pays.map((p) => ({ id: p.id, plan: planById(p.plan)?.label ?? p.plan, months: p.months, amount: p.amount, paidUntil: todayDhaka(p.paidUntil), method: p.method ?? null })),
      };
    },
  },

  // ---------- নিজের অ্যাকাউন্ট ----------
  account: { fn: async (c) => ({ hasRecovery: await hasRecoveryCode(c.user.id) }) },
  passwordChange: { fn: async (c, b) => { await changeOwnPassword(c.user.id, String(b.current ?? ""), String(b.next ?? ""), c.sessionId); return null; } },
  recoveryCreate: { fn: async (c, b) => ({ code: await createRecoveryCode(c.user.id, String(b.password ?? "")) }) },

  // ---------- দোকানের ছবি, ক্যাটাগরি, বাড়তি ঘর ----------
  logoSave: { act: "settings", fn: async (c, b) => { await setLogo(actor(c), typeof b.data === "string" ? b.data : null); return null; } },
  logoInfo: { fn: async (c) => ({ version: await logoVersion(c.shop.id) }) },
  categoryAdd: { act: "settings", fn: async (c, b) => { await productsSrv.addCategory(actor(c), String(b.name ?? "")); return null; } },
  categoryDelete: { act: "settings", fn: async (c, b) => { await productsSrv.deleteCategory(actor(c), id(b.id)); return null; } },
  fieldAdd: {
    act: "settings",
    fn: async (c, b) => {
      const type = (["text", "number", "date", "select"].includes(String(b.type)) ? b.type : "text") as "text" | "number" | "date" | "select";
      await productsSrv.addField(actor(c), { label: String(b.label ?? ""), type, searchable: b.searchable !== false, options: Array.isArray(b.options) ? b.options.map(String) : undefined });
      return null;
    },
  },
  fieldRemove: { act: "settings", fn: async (c, b) => { await productsSrv.updateField(actor(c), id(b.id), { active: false }); return null; } },
  fieldsAll: { act: "settings", fn: async (c) => (await getFields(c.shop.id)).map((f) => ({ id: f.id, key: f.key, label: f.label, type: f.type, options: f.options ?? [] })) },

  // ---------- গ্রাহকের কাছে পাঠানো (WhatsApp) ----------
  // বিক্রির রসিদ: বার্তার লেখা, লগইন ছাড়া খোলা রসিদের লিংক আর wa.me লিংক
  saleShare: {
    act: "sell",
    fn: async (c, b) => {
      const s = await getSale(c.shop.id, id(b.id, "বিক্রি পাওয়া যায়নি"));
      if (!s) throw new ActionError(t("বিক্রি পাওয়া যায়নি"));
      const url = await shareUrl("r", s.sale.id);
      const text = saleShareText({
        shop: c.shop,
        invoiceNo: s.sale.invoiceNo,
        date: s.sale.date,
        partyName: s.party?.name ?? s.sale.customerName,
        items: s.items.map((i) => ({ name: i.name, qty: i.qty, total: i.total })),
        total: s.sale.total,
        paid: s.payments.filter((p) => p.direction === "in").reduce((a, p) => a + p.amount, 0) + s.sale.advanceUsed,
        due: s.sale.due,
        balance: s.party?.balance,
        url,
      });
      return { text, url, phone: s.party?.phone ?? null, whatsapp: waLink(s.party?.phone, text) };
    },
  },
  // পার্টির খাতার হিসাব / বাকির তাগাদা
  partyShare: {
    act: "editParties",
    fn: async (c, b) => {
      const p = await getParty(c.shop.id, id(b.id));
      if (!p) throw new ActionError(t("পাওয়া যায়নি"));
      const url = await shareUrl("s", p.id);
      const text = dueShareText({ shop: c.shop, partyName: p.name, balance: p.balance, type: p.type, url });
      return { text, url, phone: p.phone, whatsapp: waLink(p.phone, text), promiseDate: p.promiseDate };
    },
  },
  promiseSet: { act: "collectDue", fn: async (c, b) => { await setPromiseDate(actor(c), id(b.partyId), isDate(b.date) ? (b.date as string) : null); return null; } },
  // ---------- দিনশেষে নগদ মেলানো আর দিনের হিসাব ----------
  cashCounts: { act: "reports", fn: async (c) => recentCashCounts(c.shop.id, 20) },
  cashCount: {
    act: "reports",
    write: true,
    fn: async (c, b) => {
      const r = await recordCashCount(actor(c), { counted: Number(b.counted), note: str(b.note), adjust: !!b.adjust });
      return { expected: r.expected, counted: r.counted, diff: r.diff, adjusted: r.adjusted };
    },
  },
  dailySummary: {
    act: "reports",
    fn: async (c) => {
      const today = todayDhaka();
      const [day, bal, counts] = await Promise.all([periodSummary(c.shop.id, today, today), balances(c.shop.id), recentCashCounts(c.shop.id, 5)]);
      const last = counts.find((x) => x.date === today && x.method === "cash");
      const text = dailyShareText({ shop: c.shop, date: today, sales: day.sales, collected: day.collected, expenses: day.expenses, profit: day.profit, cashIn: day.cashIn, cashOut: day.cashOut, handCash: bal.cash ?? 0, count: last ? { counted: last.counted, diff: last.diff } : null });
      return { text, whatsapp: waLink(null, text) };
    },
  },
  // ---------- মালিকের খাতা, কেনার তালিকা, মেয়াদ ----------
  activity: { act: "users", fn: async (c, b) => listActivity(c.shop.id, { action: str(b.action), before: str(b.before) ? new Date(String(b.before)) : undefined, limit: 100 }) },
  restock: { act: "reports", fn: async (c) => restockList(c.shop.id) },
  expiring: { act: "viewProducts", fn: async (c, b) => expiringProducts(c.shop.id, Number(b.days) > 0 ? Math.min(365, Number(b.days)) : 30) },
  topProducts: { act: "sell", fn: async (c) => topProductIds(c.shop.id) },
  setup: { fn: async (c) => (c.role === "owner" ? setupSteps(c.shop.id, c.user.id) : []) },
  qrGet: { fn: async (c) => getQr(c.shop.id) },
  qrSave: { act: "settings", fn: async (c, b) => { await setQr(actor(c), typeof b.data === "string" ? b.data : null, str(b.label)); return null; } },
  // ---------- খাতার ছবি: মালিকের মেলানো মনে রাখা ----------
  saveAliases: {
    act: "sell",
    fn: async (c, b) => {
      const pairs = (Array.isArray(b.pairs) ? b.pairs : []).map((x) => ({ text: String((x as B)?.text ?? "").slice(0, 120), productId: String((x as B)?.productId ?? "") })).filter((x) => x.text && isUuid(x.productId));
      await saveAliases(actor(c), pairs);
      return null;
    },
  },
};

const IMPORT_CHUNK = 500;
async function importStep(c0: Ctx, b: B, run: boolean) {
  const kind = b.kind === "parties" ? "parties" : "products";
  const c = await actionCtx(kind === "parties" ? "purchase" : "editProducts", { write: run });
  const data = typeof b.data === "string" ? b.data : "";
  if (!data || data.length > 14_000_000) throw new ActionError(t("ফাইলটা অনেক বড়, ছোট ফাইল দিন"));
  let all: unknown[][];
  try {
    const buf = Buffer.from(data, "base64");
    all = await readRowsFrom(String(b.fileName ?? "file.xlsx"), buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
  } catch {
    throw new ActionError(t("ফাইল পড়া যায়নি। Excel (.xlsx) বা CSV ফাইল দিন।"));
  }
  if (all.length < 2) throw new ActionError(t("ফাইলে হেডার আর অন্তত একটা সারি থাকতে হবে"));
  const header = all[0].map((x) => String(x ?? "").trim());
  const body = all.slice(1, 20001);
  const given = Array.isArray(b.map) && b.map.length === header.length ? b.map.map(String) : null;
  const offset = Math.max(0, Math.floor(Number(b.offset) || 0));
  if (kind === "products") {
    const fields = (await getFields(c.shop.id)).filter((f) => f.active);
    const ok = new Set<string>(["", ...BASE_COLUMNS.map((x) => x.id), ...fields.map((f) => `attr:${f.key}`)]);
    const map = (given ? given.map((x) => (ok.has(x) ? x : "")) : autoMapProducts(header, fields)) as ProductTarget[];
    const rows = productRows(body, map);
    if (run) {
      if (!map.includes("name")) throw new ActionError(t("নামের কলাম বাছুন"));
      const r = await importProducts(actor(c), rows.slice(offset, offset + IMPORT_CHUNK));
      const next = offset + IMPORT_CHUNK;
      return { ...r, next: next < rows.length ? next : null, total: rows.length };
    }
    const named = rows.filter((x) => x.name?.trim());
    const existing = map.includes("name") ? (await previewProductImport(c.shop.id, named.map((x) => ({ name: x.name, code: x.code ?? null })))).existing : 0;
    return {
      kind, header, map, source: detectSource(header, "products"), total: rows.length, valid: named.length, existing,
      issues: productIssues(rows, map),
      targets: [{ id: "", label: t("— বাদ দিন —") }, ...BASE_COLUMNS.map((x) => ({ id: x.id, label: t(x.label) })), ...fields.map((f) => ({ id: `attr:${f.key}`, label: f.label }))],
      sample: named.slice(0, 5).map((x) => [x.name, x.code ?? "", x.salePrice ?? null, x.stock ?? null]),
    };
  }
  const defType = b.defType === "supplier" ? "supplier" : "customer";
  const ok = new Set<string>(["", ...PARTY_COLS.map((x) => x.id)]);
  const map = (given ? given.map((x) => (ok.has(x) ? x : "")) : autoMapParties(header)) as PartyCol[];
  const rows = partyRows(body, map, defType);
  if (run) {
    if (!map.includes("name")) throw new ActionError(t("নামের কলাম বাছুন"));
    const r = await importParties(actor(c), rows.slice(offset, offset + IMPORT_CHUNK));
    const next = offset + IMPORT_CHUNK;
    return { ...r, next: next < rows.length ? next : null, total: rows.length };
  }
  const live = rows.filter((x) => x.name && !isWalkIn(x.name));
  const existing = map.includes("name") ? (await previewPartyImport(c.shop.id, live.map((x) => ({ type: x.type, name: x.name, phone: x.phone })))).existing : 0;
  return {
    kind, header, map, source: detectSource(header, "parties"), total: rows.length, valid: live.length, existing,
    issues: partyIssues(rows),
    targets: [{ id: "", label: t("— বাদ দিন —") }, ...PARTY_COLS.map((x) => ({ id: x.id, label: t(x.label) }))],
    sample: live.slice(0, 5).map((x) => [x.name, x.phone ?? "", x.amount ?? 0, x.type]),
  };
}

async function handlePOST(req: Request, op: string) {
  const body = ((await req.json().catch(() => ({}))) ?? {}) as B;
  const o = OPS[op];
  return appJson(async (ctx) => {
    if (!o) throw new ActionError(t("কিছু একটা সমস্যা হয়েছে, আবার চেষ্টা করুন"));
    const c = o.act ? await actionCtx(o.act, { write: !!o.write }) : ctx;
    return o.fn(c, body);
  });
}

export const POST = async (req: Request, { params }: { params: Promise<{ op: string }> }) => {
  const { op } = await params;
  return withLang(() => handlePOST(req, op));
};
