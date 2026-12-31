"use client";

import { t as tr } from "@/lib/i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { ProductPicker, type PickedProduct } from "@/components/product-picker";
import { TopPicks } from "@/components/top-picks";
import { QuickProduct } from "@/components/quick-product";
import { cachedProduct, onCatalogChange, syncCatalog } from "@/lib/product-cache";
import { addToOutbox, onOutboxChange, outboxQty } from "@/lib/outbox";
import { PartyPicker, balanceText, type PickedParty } from "@/components/party-picker";
import { computeSale, lineTotal } from "@/lib/sale-math";
import { moneyInput, parseMoney, parseQty, qtyText, tk, toBn, todayDhaka } from "@/lib/format";
import { postJson, uuid } from "@/lib/api-client";
import { PAYMENT_METHODS } from "@/lib/business-types";
import { DateInput } from "@/components/date-input";

// লাইনের নিজের পরিচয় (একই মাল কয়েক লাইনে থাকতে পারে, তাই productId দিয়ে আলাদা করা যায় না)
const newUid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export type Line = {
  uid?: string;
  productId: string;
  name: string;
  code: string | null;
  unit: string;
  stock: number;
  isService: boolean;
  qty: string;
  price: string;
  discount: string;
  retail?: number; // পয়সা: খুচরা আর পাইকারি দাম, বদলানোর বোতামের জন্য
  wholesale?: number | null;
  pd?: number | null; // প্রোডাক্টে রাখা প্রতি পিসের ছাড় (পয়সা, বা pdPct হলে শতাংশ×১০০)
  pdPct?: boolean;
  discTouched?: boolean; // নিজে ছাড় বদলালে আর নিজে থেকে হিসাব হয় না
  cost?: number; // গড় কেনা দাম (পয়সা), শুধু যারা কেনা দাম দেখতে পারে
  discPct?: string; // শতাংশে লিখলে সেটা; পরিমাণ/দাম বদলালে টাকার ছাড় এখান থেকে আবার হিসাব
};

// শতাংশ থেকে টাকার ছাড় (পয়সা)
function pctToTk(pct: string, qty: number, price: number): number {
  const p = Math.min(100, Math.max(0, Number(String(pct).replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)))) || 0));
  return Math.round((qty * price * p) / 100);
}

// প্রোডাক্টের ছাড় থেকে লাইনের ছাড় (পয়সা)
function autoDisc(l: Pick<Line, "pd" | "pdPct">, qty: number, price: number): number {
  if (!l.pd) return 0;
  const gross = Math.round(qty * price);
  const d = l.pdPct ? Math.round((gross * l.pd) / 10000) : Math.round(l.pd * qty);
  return Math.max(0, Math.min(gross, d));
}

export type Draft = {
  v: 1;
  clientKey: string;
  date: string;
  dateTouched?: boolean; // হাতে তারিখ বদলানো হলে; না হলে সবসময় আজকের তারিখ (পুরোনো ড্রাফটে গতকালের তারিখ যাতে না থাকে)
  lines: Line[];
  party: PickedParty | null;
  customerName: string;
  discount: string;
  discountPct: boolean;
  delivery: string;
  payments: { method: string; amount: string }[];
  paidTouched: boolean;
  note: string;
  wholesale?: boolean; // পাইকারি দামে বিক্রি
  quotationId?: string; // কোটেশন থেকে বিক্রিতে আনা হলে
  quoteNo?: number;
  salesOrderId?: string; // সেলস অর্ডার থেকে বিক্রিতে আনা হলে
  orderNo?: number;
  advanceAvail?: number; // অর্ডারের কাটার মতো অগ্রিম (পয়সা)
  dueDate?: string; // শুধু অর্ডারে: মাল দেওয়ার তারিখ
  validUntil?: string; // শুধু কোটেশনে
  editOldQty?: Record<string, number>; // এডিটে: আগের বিলে যে পরিমাণ ছিল, সেভে সেটা স্টকে ফেরে
  editOldCost?: Record<string, number>; // এডিটে: আগের বিলের মালের কেনা দাম (লাভ আগের মতো থাকে)
  updatedAt: number;
};

type SavedItem = { name: string; unit: string | null; qty: number; price: number; discount: number; total: number; profit: number | null };
type Saved = {
  id: string;
  invoiceNo: number;
  total: number;
  due: number;
  change: number;
  duplicate?: boolean;
  subtotal?: number;
  discount?: number;
  deliveryFee?: number;
  items?: SavedItem[];
};
type Status = { kind: "idle" } | { kind: "saving" } | { kind: "failed"; error: string; network?: boolean } | { kind: "saved"; sale: Saved; changedAfter?: boolean };

function emptyDraft(): Draft {
  return {
    v: 1,
    clientKey: uuid(),
    date: todayDhaka(),
    lines: [],
    party: null,
    customerName: "",
    discount: "",
    discountPct: false,
    delivery: "",
    payments: [{ method: "cash", amount: "" }],
    paidTouched: false,
    note: "",
    updatedAt: Date.now(),
  };
}

export function SaleScreen({ storageKey, canBackdate, canAddProduct, units, mode = "sale", nextNo, allowBelowCost = false, blockNoStock = false, edit, topIds = [] }: {
  storageKey: string;
  topIds?: string[]; // বেশি বিক্রি হওয়া মাল, এক চাপে যোগ
  edit?: { id: string; invoiceNo: number; draft: Draft }; // বিক্রি এডিট
  allowBelowCost?: boolean;
  blockNoStock?: boolean;
  nextNo?: number;
  canBackdate: boolean;
  canAddProduct: boolean;
  units: string[];
  mode?: "sale" | "quote" | "order";
}) {
  const quote = mode === "quote";
  const order = mode === "order";
  // কোন পাতা, কী নাম: বিক্রি, কোটেশন বা সেলস অর্ডার
  const kindNo = quote ? tr("কোটেশন #") : order ? tr("সেলস অর্ডার #") : tr("বিক্রি #");
  const base = quote ? "quotations" : order ? "orders" : "sales";
  const router = useRouter();
  const [quickName, setQuickName] = useState<string | null>(null);
  const [swapIdx, setSwapIdx] = useState<number | null>(null); // কোন লাইনের প্রোডাক্ট বদলানো হচ্ছে
  const [d, setD] = useState<Draft>(() => edit?.draft ?? emptyDraft());
  const [restored, setRestored] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [lastSaved, setLastSaved] = useState<Saved | null>(null);
  // নেট ছাড়া ফোনে জমা হওয়া শেষ বিক্রি (বিল নম্বর নেট এলে বসবে)
  const [lastQueued, setLastQueued] = useState<{ total: number; due: number; change: number } | null>(null);
  // জমা থাকা বিক্রিতে যে মাল গেছে, স্টক থেকে বাদ দিয়ে দেখাতে
  const [pendingQty, setPendingQty] = useState<Map<string, number>>(() => new Map());
  const [no, setNo] = useState(edit?.invoiceNo ?? nextNo ?? 0);
  const printWin = useRef<Window | null>(null);
  // সেভ হয়ে বিস্তারিত পাতায় যাওয়ার সময়: এরপর কোনো বদলে (যেমন স্টক নতুন করে আসা) ড্রাফট আর লেখা হবে না
  const leaving = useRef(false);

  // ব্রাউজারে রাখা আগের অসম্পূর্ণ বিক্রি ফিরিয়ে আনা
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw) as Draft;
        if (saved?.v === 1 && saved.lines?.length) {
          setD(edit ? saved : saved.dateTouched ? saved : { ...saved, date: todayDhaka() });
          setRestored(true);
        }
      }
    } catch {
      /* ড্রাফট পড়া না গেলে নতুন শুরু */
    }
    setLoaded(true);
  }, [storageKey]);

  // প্রতিটা বদলে ড্রাফট সেভ (সার্ভারে সেভ হওয়ার আগ পর্যন্ত থাকে)
  useEffect(() => {
    if (!loaded || status.kind === "saved" || leaving.current) return;
    try {
      if (d.lines.length) localStorage.setItem(storageKey, JSON.stringify(d));
      else localStorage.removeItem(storageKey);
    } catch {
      /* স্টোরেজ ভর্তি */
    }
  }, [d, loaded, storageKey, status.kind]);

  // লাইনে রাখা স্টক পুরোনো হতে পারে (ড্রাফট আগে বানানো, পরে স্টক বদলেছে)। তালিকা আপডেট হলেই
  // প্রতিটা লাইনের স্টক এখনকার সংখ্যায় মেলানো, যাতে "স্টকের চেয়ে বেশি" ভুল না দেখায়।
  useEffect(() => {
    if (!loaded) return;
    const refresh = () =>
      setD((x) => {
        let changed = false;
        const lines = x.lines.map((l) => {
          const p = cachedProduct(l.productId);
          // স্টক আর গড় কেনা দাম দুটোই এখনকার: খাতার ছবি, কোটেশন, অর্ডার বা পুরোনো ড্রাফট থেকে আসা
          // লাইনে কেনা দাম থাকে না, তখন "মোট লাভ" দেখাত না
          const cost = p?.purchasePrice === undefined ? undefined : (x.editOldCost?.[l.productId] ?? p.purchasePrice);
          if (p && (p.stock !== l.stock || cost !== l.cost)) {
            changed = true;
            return { ...l, stock: p.stock, cost };
          }
          return l;
        });
        return changed ? { ...x, lines } : x;
      });
    refresh();
    const off = onCatalogChange(refresh);
    syncCatalog(true);
    return () => {
      off();
    };
  }, [loaded]);

  useEffect(() => {
    if (edit || quote || order) return;
    const load = () => setPendingQty(outboxQty());
    load();
    return onOutboxChange(load);
  }, [edit, quote, order]);

  const update = (patch: Partial<Draft>) => {
    if (status.kind === "failed") setStatus({ kind: "idle" });
    setD((x) => ({ ...x, ...patch, updatedAt: Date.now() }));
  };

  const items = d.lines.map((l) => ({ qty: parseQty(l.qty), price: parseMoney(l.price), discount: parseMoney(l.discount) }));
  // লাইন যোগ/বাদ হলে চলতি "প্রোডাক্ট বদলানো" বন্ধ (ক্রম সরে যায়)
  useEffect(() => setSwapIdx(null), [d.lines.length]);
  const subtotal = items.reduce((s, i) => s + lineTotal(i), 0);
  // ছাড়ের আগের দাম কেনা দামের চেয়ে কম কিনা (কেনা দাম জানা থাকলে); ছাড় দিয়ে কম দেওয়া চলে, সেটা লাভ থেকে কাটে
  const belowCost = d.lines.map((l, i) => !l.isService && !!l.cost && items[i].price < l.cost);
  const billDiscount = d.discountPct ? Math.round((subtotal * Math.min(100, Number(parseQty(d.discount)))) / 100) : parseMoney(d.discount);
  const delivery = parseMoney(d.delivery);
  const totalBeforePay = Math.max(0, subtotal - billDiscount + delivery);

  // কেউ জমার ঘর না ছুঁলে ধরে নেওয়া হয় পুরো টাকা নগদে
  // অর্ডার থেকে আনা বিক্রিতে অগ্রিম নিজে থেকে কাটে
  const adv = !quote && !order && d.salesOrderId ? Math.min(d.advanceAvail ?? 0, totalBeforePay) : 0;
  const userPays = d.paidTouched
    ? d.payments.map((p) => ({ method: p.method, amount: parseMoney(p.amount) }))
    : order
      ? []
      : [{ method: "cash", amount: totalBeforePay - adv }];
  const payments = quote ? [{ method: "cash", amount: totalBeforePay }] : [...userPays, ...(adv ? [{ method: "advance", amount: adv }] : [])];
  const t = computeSale({ items, discount: billDiscount, deliveryFee: delivery, payments });
  // পুরো বিলের লাভ (গড় কেনা দামে), সব ছাড়ের পর; কেনা দাম যারা দেখে শুধু তাদের, আর সব লাইনের কেনা দাম জানা থাকলে
  const profit = d.lines.length && d.lines.every((l) => l.cost !== undefined)
    ? t.total - delivery - d.lines.reduce((sum, l, i) => sum + Math.round(items[i].qty * (l.cost ?? 0)), 0)
    : null;

  const oldQty = (id: string) => d.editOldQty?.[id] ?? 0;
  // একই মাল কয়েক লাইনে থাকলে স্টকের সাথে সব লাইনের মোট পরিমাণ মেলানো হয়
  const qtyOf = new Map<string, number>();
  d.lines.forEach((l, i) => qtyOf.set(l.productId, (qtyOf.get(l.productId) ?? 0) + items[i].qty));
  const overStock = (l: Line) => !l.isService && (qtyOf.get(l.productId) ?? 0) > l.stock + oldQty(l.productId) - (pendingQty.get(l.productId) ?? 0);
  const stockWarn = d.lines.some((l) => overStock(l));

  // একই মাল আবার বাছলে আলাদা লাইন হয় (আগের লাইনে যোগ হয় না), চানচলের চাওয়া ২৭ ডিসেম্বর
  function addProduct(p: PickedProduct) {
    {
      const price = d.wholesale && p.wholesalePrice ? p.wholesalePrice : p.salePrice;
      const disc = autoDisc({ pd: p.discount, pdPct: p.discountPct }, 1, price);
      update({
        lines: [
          ...d.lines,
          {
            uid: newUid(),
            productId: p.id,
            name: p.name,
            code: p.code,
            unit: p.unit,
            stock: p.stock,
            isService: p.isService,
            qty: "1",
            price: moneyInput(price),
            discount: moneyInput(disc),
            retail: p.salePrice,
            wholesale: p.wholesalePrice ?? null,
            cost: p.purchasePrice === undefined ? undefined : (d.editOldCost?.[p.id] ?? p.purchasePrice),
            pd: p.discount ?? null,
            pdPct: !!p.discountPct,
          },
        ],
      });
    }
  }

  // লাইনের নামে চাপ দিয়ে অন্য প্রোডাক্ট বাছলে: পরিমাণ থাকে, দাম আর প্রোডাক্টের ছাড় নতুন প্রোডাক্ট থেকে।
  // নতুনটা অন্য লাইনে থাকলেও এই লাইন আলাদাই থাকে।
  function swapProduct(i: number, p: PickedProduct) {
    setSwapIdx(null);
    const old = d.lines[i];
    if (!old || old.productId === p.id) return;
    const qty = parseQty(old.qty) || 1;
    const price = d.wholesale && p.wholesalePrice ? p.wholesalePrice : p.salePrice;
    const disc = autoDisc({ pd: p.discount, pdPct: p.discountPct }, qty, price);
    update({
      lines: d.lines.map((l, j) =>
        j === i
          ? {
              uid: old.uid ?? newUid(),
              productId: p.id,
              name: p.name,
              code: p.code,
              unit: p.unit,
              stock: p.stock,
              isService: p.isService,
              qty: old.qty,
              price: moneyInput(price),
              discount: moneyInput(disc),
              retail: p.salePrice,
              wholesale: p.wholesalePrice ?? null,
              cost: p.purchasePrice === undefined ? undefined : (d.editOldCost?.[p.id] ?? p.purchasePrice),
              pd: p.discount ?? null,
              pdPct: !!p.discountPct,
            }
          : l,
      ),
    });
  }

  // খুচরা/পাইকারি বদলালে লাইনের দামও বদলায় (যে প্রোডাক্টের পাইকারি দাম নেই সেটা খুচরাতেই থাকে)
  function setWholesale(on: boolean) {
    update({
      wholesale: on,
      lines: d.lines.map((l) => (l.retail === undefined ? l : withAuto(l, { price: moneyInput(on && l.wholesale ? l.wholesale : l.retail) }))),
    });
  }

  // পরিমাণ বা দাম বদলালে প্রোডাক্টের ছাড় নতুন করে হিসাব (নিজে ছাড় না বদলে থাকলে)
  function withAuto(l: Line, patch: Partial<Line>): Line {
    const n = { ...l, ...patch };
    if (patch.discPct !== undefined) return { ...n, discTouched: true, discount: moneyInput(pctToTk(patch.discPct, parseQty(n.qty), parseMoney(n.price))) };
    if (patch.discount !== undefined) return { ...n, discTouched: true, discPct: undefined };
    if (n.discPct !== undefined && (patch.qty !== undefined || patch.price !== undefined)) {
      n.discount = moneyInput(pctToTk(n.discPct, parseQty(n.qty), parseMoney(n.price)));
      return n;
    }
    if (n.pd && !n.discTouched && (patch.qty !== undefined || patch.price !== undefined)) {
      n.discount = moneyInput(autoDisc(n, parseQty(n.qty), parseMoney(n.price)));
    }
    return n;
  }

  function setLine(i: number, patch: Partial<Line>) {
    update({ lines: d.lines.map((l, j) => (j === i ? withAuto(l, patch) : l)) });
  }

  function startNew() {
    try {
      localStorage.removeItem(storageKey);
    } catch {}
    setD(edit ? edit.draft : emptyDraft());
    if (status.kind === "saved" && !edit) setNo(status.sale.invoiceNo + 1);
    setStatus({ kind: "idle" });
    setRestored(false);
  }

  function saleBody() {
    return {
      clientKey: d.clientKey,
      date: edit || d.dateTouched ? d.date : todayDhaka(),
      partyId: d.party?.id ?? null,
      customerName: d.customerName,
      items: d.lines.map((l, i) => ({ productId: l.productId, qty: items[i].qty, price: items[i].price, discount: items[i].discount })),
      discount: billDiscount,
      deliveryFee: delivery,
      note: d.note,
    };
  }

  // নেট নেই: বিক্রি ফোনে জমা রেখে নতুন বিক্রি শুরু
  function queueOffline() {
    const ok = addToOutbox({
      clientKey: d.clientKey,
      body: { ...saleBody(), payments, quotationId: d.quotationId ?? null, salesOrderId: d.salesOrderId ?? null, offlineAt: new Date().toISOString() },
      createdAt: new Date().toISOString(),
      total: t.total,
      due: t.due,
      partyName: d.party?.name ?? null,
      names: d.lines.map((l) => l.name),
      draft: d,
    });
    if (!ok) return setStatus({ kind: "failed", error: tr("নেট নেই, আর ফোনে জমা রাখা গেল না। ড্রাফট রাখা আছে, নেট এলে আবার সেভ চাপুন।"), network: true });
    setLastSaved(null);
    setLastQueued({ total: t.total, due: t.due, change: t.change });
    startNew();
  }

  async function save(print: boolean, andNew = false) {
    if (!d.lines.length) return setStatus({ kind: "failed", error: tr("অন্তত একটা প্রোডাক্ট যোগ করুন") });
    // কোটেশনে শুধু সতর্কতা; বিক্রি আর সেলস অর্ডারে দোকান অনুমতি না দিলে আটকায় (সার্ভারও দেখে)
    // স্টকের চেয়ে বেশি: মালিক চালু করলে বিক্রি আটকায় (অর্ডার/কোটেশনে স্টক বদলায় না, তাই আটকায় না)
    if (!quote && !order && blockNoStock && stockWarn)
      return setStatus({ kind: "failed", error: tr("কিছু প্রোডাক্ট স্টকে নেই বা কম আছে (লাল লেখা)। পরিমাণ কমান বা আগে কেনা লিখুন।") });
    if (!quote && !allowBelowCost && belowCost.some(Boolean))
      return setStatus({ kind: "failed", error: tr("কিছু লাইনের দাম কেনা দামের চেয়ে কম। দাম ঠিক করুন; কম দিতে হলে ছাড়ের ঘরে দিন।") });
    if (order && t.paid > 0 && !d.party) return setStatus({ kind: "failed", error: tr("অগ্রিম নিতে কাস্টমার বেছে নিন") });
    if (!quote && !order && t.due > 0 && !d.party) return setStatus({ kind: "failed", error: tr("৳{0} বাকি থাকছে। বাকিতে বিক্রি করতে কাস্টমার বেছে নিন।", toBn(t.due / 100)) });
    // নতুন বিক্রি নেট ছাড়া: ফোনে জমা, নেট এলে নিজে থেকে যাবে (একই clientKey, তাই দুইবার সেভ হয় না)
    const offlineOk = !edit && !quote && !order;
    if (offlineOk && typeof navigator !== "undefined" && !navigator.onLine) return queueOffline();
    if (print) printWin.current = window.open("", "_blank");
    setStatus({ kind: "saving" });
    const body = saleBody();
    const r = edit
      ? await postJson<Saved>(`/api/sales/${edit.id}`, { ...body, payments }, 20000, "PUT")
      : quote
      ? await postJson<Saved>("/api/quotations", { ...body, validUntil: d.validUntil || null })
      : order
        ? await postJson<Saved>("/api/orders", { ...body, kind: "sale", dueDate: d.dueDate || null, advance: t.paid, advanceMethod: userPays[0]?.method ?? "cash" })
        : await postJson<Saved>("/api/sales", { ...body, payments, quotationId: d.quotationId ?? null, salesOrderId: d.salesOrderId ?? null });
    if (!r.ok) {
      printWin.current?.close();
      if (offlineOk && r.network) return queueOffline();
      return setStatus({ kind: "failed", error: r.error, network: r.network });
    }
    // সার্ভার নিশ্চিত করেছে, এবার ড্রাফট মোছো
    try {
      localStorage.removeItem(storageKey);
    } catch {}
    // নেট সমস্যার সময় আগের অনুরোধটাই সেভ হয়ে গিয়ে থাকলে, পরে করা বদল তাতে নেই
    syncCatalog(true); // স্টক বদলেছে
    const changedAfter = !!r.data.duplicate && (r.data.total !== t.total || r.data.due !== t.due);
    if (andNew && !changedAfter) {
      // সেভ হলো, সাথে সাথে নতুন বিক্রি; উপরে সেভ হওয়ার খবর থাকে
      setLastSaved(r.data);
      setLastQueued(null);
      setNo(r.data.invoiceNo + 1);
      startNew();
      return;
    }
    if (!quote && !order) {
      leaving.current = true;
      try {
        localStorage.removeItem(storageKey);
      } catch {}
      // বিক্রি সেভ হলে সরাসরি সেই বিক্রির বিস্তারিত পাতা (প্রিন্ট, মাল ফেরত, এডিট, বাতিল, লাভ সব সেখানে), মাথায় সেভ হওয়ার খবর
      if (print && printWin.current) printWin.current.location.href = `/${base}/${r.data.id}/print?auto=1`;
      const q = new URLSearchParams({ saved: edit ? "edit" : "1" });
      if (r.data.change > 0) q.set("change", String(r.data.change));
      if (changedAfter) q.set("late", "1");
      router.push(`/sales/${r.data.id}?${q}`);
      return;
    }
    setStatus({ kind: "saved", sale: r.data, changedAfter });
    if (print && printWin.current) printWin.current.location.href = order ? `/orders/${r.data.id}` : `/${base}/${r.data.id}/print?auto=1`;
  }

  // Ctrl+S / F9 দিয়ে সেভ
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey && e.key === "s") || e.key === "F9") {
        e.preventDefault();
        saveRef.current(false);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const quick = useMemo(() => {
    const total = t.total;
    if (!total) return [];
    const opts = new Set<number>();
    for (const n of [50000, 100000, 50000 * Math.ceil(total / 50000), 100000 * Math.ceil(total / 100000)]) if (n > total) opts.add(n);
    return [...opts].sort((a, b) => a - b).slice(0, 3);
  }, [t.total]);

  if (status.kind === "saved") {
    const s = status.sale;
    const items = s.items ?? [];
    const showProfit = items.length > 0 && items.every((i) => i.profit !== null);
    const profit = showProfit ? items.reduce((a, i) => a + (i.profit ?? 0), 0) - (s.discount ?? 0) : 0;
    return (
      <div className={`mx-auto space-y-4 p-4 text-center ${items.length ? "max-w-3xl" : "max-w-md"}`}>
        <div className="card space-y-2 p-6">
          <div className="text-4xl">✓</div>
          <div className="text-xl font-semibold text-brand-700">{kindNo}{toBn(s.invoiceNo)} {edit ? tr("এডিট হয়েছে") : tr("সেভ হয়েছে")}</div>
          <div className="text-slate-600">{tr("মোট")} {tk(s.total)}{s.due > 0 && <> {tr("· বাকি")} {tk(s.due)}</>}</div>
          {order && <div className="text-sm text-slate-500">{tr("স্টক বদলায়নি। মাল দেওয়ার দিন অর্ডারের পাতা থেকে বিক্রিতে নিন।")}</div>}
          {quote && <div className="text-sm text-slate-500">{tr("স্টক বা হিসাবে কিছু বদলায়নি। কাস্টমার রাজি হলে কোটেশনের পাতা থেকে বিক্রিতে নিন।")}</div>}
          {s.change > 0 && <div className="rounded-lg bg-amber-50 p-3 text-2xl font-bold text-amber-700">{tr("ফেরত দিন")} {tk(s.change)}</div>}
        </div>
        {items.length > 0 && (
          <div className="card overflow-x-auto text-left">
            <table className="table">
              <thead>
                <tr>
                  <th className="w-10">{tr("ক্রম")}</th>
                  <th>{tr("প্রোডাক্ট")}</th>
                  <th className="text-right">{tr("পরিমাণ")}</th>
                  <th className="text-right">{tr("দাম")}</th>
                  <th className="text-right">{tr("মোট")}</th>
                  {showProfit && <th className="text-right">{tr("লাভ")}</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((i, n) => (
                  <tr key={n}>
                    <td className="text-slate-500">{toBn(n + 1)}</td>
                    <td>{i.name}</td>
                    <td className="text-right">{qtyText(i.qty)} {tr(i.unit ?? "")}</td>
                    <td className="text-right">
                      {tk(i.price)}
                      {i.discount > 0 && <div className="text-xs text-slate-500">{tr("ছাড়")} {tk(i.discount)}</div>}
                    </td>
                    <td className="text-right font-medium">{tk(i.total)}</td>
                    {showProfit && <td className={`text-right ${(i.profit ?? 0) < 0 ? "text-red-600" : "text-slate-500"} money`}>{tk(i.profit ?? 0)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="ml-auto max-w-xs space-y-1 border-t border-slate-200 p-3 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">{tr("মোট")}</span><span>{tk(s.subtotal ?? 0)}</span></div>
              {(s.discount ?? 0) > 0 && <div className="flex justify-between"><span className="text-slate-500">{tr("ছাড়")}</span><span>-{tk(s.discount ?? 0)}</span></div>}
              {(s.deliveryFee ?? 0) > 0 && <div className="flex justify-between"><span className="text-slate-500">{tr("ডেলিভারি")}</span><span>{tk(s.deliveryFee ?? 0)}</span></div>}
              <div className="flex justify-between border-t border-slate-200 pt-1 font-semibold"><span>{tr("সর্বমোট")}</span><span>{tk(s.total)}</span></div>
              {showProfit && (
                <div className="flex justify-between">
                  <span className="text-slate-500">{tr("মোট লাভ")} <span className="text-xs">{tr("(গড় কেনা দামে)")}</span></span>
                  <span className={`money ${profit < 0 ? "text-red-600" : "text-brand-700"}`}>{tk(profit)}</span>
                </div>
              )}
            </div>
          </div>
        )}
        {status.changedAfter && (
          <p className="rounded-lg bg-red-50 p-3 text-left text-sm text-red-700">
            {tr("নেট সমস্যার সময় এই বিক্রিটা আগেই সেভ হয়ে গিয়েছিল, তাই পরে করা বদলগুলো এতে নেই। বিস্তারিত দেখে দরকার হলে বাকিটা নতুন বিক্রি হিসেবে লিখুন।")}
          </p>
        )}
        <div className="flex justify-center gap-2">
          {!order && <a href={`/${base}/${s.id}/print`} target="_blank" className="btn-secondary">{tr("🖨 প্রিন্ট")}</a>}
          {edit ? (
            <Link href="/sales/new" className="btn-primary" autoFocus>{tr("+ নতুন বিক্রি")}</Link>
          ) : (
            <button className="btn-primary" autoFocus onClick={startNew}>{quote ? tr("+ নতুন কোটেশন") : order ? tr("+ নতুন অর্ডার") : tr("+ নতুন বিক্রি")}</button>
          )}
        </div>
        <Link href={`/${base}/${s.id}`} className="block text-sm text-slate-500 underline">{order ? tr("অর্ডারের বিস্তারিত") : quote ? tr("কোটেশনের বিস্তারিত") : tr("বিক্রির বিস্তারিত")}</Link>
      </div>
    );
  }

  const isCredit = d.paidTouched && t.paid - adv === 0;
  const setCash = () => update({ paidTouched: false });
  const setCredit = () => update({ paidTouched: true, payments: [{ method: "cash", amount: "" }] });
  const pays = d.paidTouched ? d.payments : [{ method: "cash", amount: order ? "" : moneyInput(totalBeforePay - adv) }];
  function setPay(i: number, patch: Partial<{ method: string; amount: string }>) {
    const next = [...pays];
    next[i] = { ...next[i], ...patch };
    update({ paidTouched: true, payments: next });
  }
  const busy = status.kind === "saving";

  // লেখার ঘর তালিকার নিচে: একটা মাল বাছলে সেটা পরের ক্রমে বসে, নিচে আবার খালি ঘর (খাতার মতো)
  const entryRow = (
    <div className={`flex items-center gap-2 p-3 ${d.lines.length ? "border-t border-slate-200" : ""}`}>
      <span className="hidden w-8 shrink-0 text-center text-slate-400 md:block">{d.lines.length ? toBn(d.lines.length + 1) : "#"}</span>
      <div className="min-w-0 flex-1">
        <ProductPicker tools onPick={addProduct} onCreate={canAddProduct ? (name) => setQuickName(name) : undefined} />
      </div>
    </div>
  );
  const picks = <TopPicks ids={topIds} onPick={addProduct} />;

  return (
    <div className="space-y-4 p-4 lg:p-6">
      {quickName !== null && (
        <QuickProduct
          name={quickName}
          units={units}
          showCost={canBackdate}
          onClose={() => setQuickName(null)}
          onDone={(p) => {
            setQuickName(null);
            addProduct(p);
          }}
        />
      )}

      {lastQueued && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <span className="font-semibold">✓ {tr("নেট নেই, বিক্রি ফোনে জমা হলো")}</span>
          <span>{tr("মোট")} {tk(lastQueued.total)}{lastQueued.due > 0 && <> {tr("· বাকি")} {tk(lastQueued.due)}</>}</span>
          {lastQueued.change > 0 && <span className="rounded-md bg-amber-100 px-2 py-0.5 font-semibold">{tr("ফেরত দিন")} {tk(lastQueued.change)}</span>}
          <span>{tr("নেট এলে নিজে থেকে সার্ভারে যাবে, বিল নম্বর তখন বসবে।")}</span>
          <a href="/sales/pending" className="underline">{tr("জমা থাকা বিক্রি")}</a>
          <button className="ml-auto opacity-70 hover:opacity-100" onClick={() => setLastQueued(null)} aria-label={tr("বাদ দিন")}>✕</button>
        </div>
      )}

      {lastSaved && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-700">
          <span className="font-semibold">✓ {kindNo}{toBn(lastSaved.invoiceNo)} {tr("সেভ হয়েছে")}</span>
          <span>{tr("মোট")} {tk(lastSaved.total)}{lastSaved.due > 0 && <> {tr("· বাকি")} {tk(lastSaved.due)}</>}</span>
          {lastSaved.change > 0 && <span className="rounded-md bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">{tr("ফেরত দিন")} {tk(lastSaved.change)}</span>}
          <a href={order ? `/orders/${lastSaved.id}` : `/${base}/${lastSaved.id}/print`} target={order ? undefined : "_blank"} className="underline">{order ? tr("দেখুন") : tr("🖨 প্রিন্ট")}</a>
          <button className="ml-auto text-brand-700/70 hover:text-brand-700" onClick={() => setLastSaved(null)} aria-label={tr("বাদ দিন")}>✕</button>
        </div>
      )}

      {restored && (
        <div className="flex items-center justify-between rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          <span>
            {edit
              ? tr("এই বিক্রির আগের না-সেভ করা এডিট ফিরিয়ে আনা হয়েছে।")
              : d.quotationId && d.quoteNo
              ? tr("কোটেশন #{0} থেকে আনা হয়েছে। দাম আর পরিমাণ মিলিয়ে সেভ করুন।", toBn(d.quoteNo))
              : d.salesOrderId && d.orderNo
                ? tr("সেলস অর্ডার #{0}-এর বাকি মাল আনা হয়েছে। যা দিচ্ছেন সেটুকু রেখে সেভ করুন।", toBn(d.orderNo))
              : order
                ? tr("আগের অসম্পূর্ণ অর্ডারটা ফিরিয়ে আনা হয়েছে।")
              : quote
                ? tr("আগের অসম্পূর্ণ কোটেশনটা ফিরিয়ে আনা হয়েছে।")
                : tr("আগের অসম্পূর্ণ বিক্রিটা ফিরিয়ে আনা হয়েছে।")}
          </span>
          <button className="underline" onClick={startNew}>{edit ? tr("আবার শুরু") : tr("মুছে নতুন শুরু")}</button>
        </div>
      )}

      {/* উপরের সারি: কাস্টমার, ইনভয়েস নম্বর, তারিখ, নগদ/বাকি */}
      <div className="card grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
        <div className="min-w-0">
          <div className="label">{tr("কাস্টমার")}</div>
          <PartyPicker
            type="customer"
            value={d.party}
            onChange={(party) => update({ party })}
            placeholder={quote || order ? tr("কাস্টমার খুঁজতে লিখুন (ঐচ্ছিক)") : tr("কাস্টমারের নাম বা ফোন লিখে খুঁজুন")}
            emptyChip={quote || order ? undefined : tr("নগদ বিক্রি")}
            attention={!quote && !order && isCredit && !d.party}
          />
          {!quote && !order && isCredit && !d.party && <p className="mt-1 text-sm text-amber-700">{tr("বাকিতে বিক্রি করতে কাস্টমার বেছে নিন।")}</p>}
          {!d.party && (
            <input className="input mt-2" placeholder={tr("কাস্টমারের নাম/ফোন (ঐচ্ছিক, শুধু রসিদে)")} value={d.customerName} onChange={(e) => update({ customerName: e.target.value })} />
          )}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          {no > 0 && (
            <div>
              <div className="label">{quote ? tr("কোটেশন নং") : order ? tr("অর্ডার নং") : tr("ইনভয়েস নং")}</div>
              <div className="input flex w-28 items-center bg-slate-50 text-slate-600" title={tr("সেভ করলে নম্বর ঠিক হয়")}>#{toBn(no)}</div>
            </div>
          )}
          <div>
            <div className="label">{tr("তারিখ")}</div>
            <DateInput className="w-auto" value={d.date} max={todayDhaka()} disabled={!canBackdate} onChange={(v) => update({ date: v, dateTouched: true })} />
          </div>
          {quote && (
            <div>
              <div className="label">{tr("মেয়াদ (ঐচ্ছিক)")}</div>
              <DateInput className="w-auto" value={d.validUntil ?? ""} min={d.date} onChange={(v) => update({ validUntil: v })} />
            </div>
          )}
          {order && (
            <div>
              <div className="label">{tr("মাল দেওয়ার তারিখ")}</div>
              <DateInput className="w-auto" value={d.dueDate ?? ""} min={d.date} onChange={(v) => update({ dueDate: v })} />
            </div>
          )}
          {!quote && !order && (
            <div>
              <div className="label">{tr("বিক্রির ধরন")}</div>
              <Seg options={[[tr("নগদ"), !isCredit, setCash], [tr("বাকি"), isCredit, setCredit]]} />
            </div>
          )}
          <div>
            <div className="label">{tr("দাম")}</div>
            <Seg options={[[tr("খুচরা"), !d.wholesale, () => setWholesale(false)], [tr("পাইকারি"), !!d.wholesale, () => setWholesale(true)]]} />
          </div>
        </div>
      </div>

      {/* আইটেমের টেবিল, পুরো চওড়া */}
      <div className="card">
        <div className="hidden gap-2 border-b border-slate-200 px-3 py-2 text-xs font-semibold text-slate-500 md:grid md:grid-cols-[2rem_minmax(0,1fr)_6.5rem_7.5rem_11rem_8rem_2rem]">
          <span className="text-center">{tr("ক্রম")}</span>
          <span>{tr("আইটেম")}</span>
          <span>{tr("পরিমাণ")}</span>
          <span>{tr("দাম")}</span>
          <span>{tr("ছাড়")}</span>
          <span>{tr("মোট দাম")}</span>
          <span />
        </div>
        {d.lines.length === 0 ? (
          <>
            {entryRow}
            {picks}
            <div className="p-8 pt-4 text-center text-slate-500">
            {tr("প্রোডাক্ট খুঁজে Enter চাপুন বা ক্লিক করুন।")}
            {canAddProduct && <div className="mt-1 text-sm">{tr("তালিকায় না থাকলে \"+ নতুন প্রোডাক্ট\" থেকে এখনই বানানো যায়।")}</div>}
            <div className="mt-1 text-xs">{tr("সেভ: Ctrl+S বা F9")}</div>
            </div>
          </>
        ) : (
          <div className="divide-y divide-slate-100">
            {d.lines.map((l, i) => {
              const over = overStock(l);
              return (
                <div key={l.uid ?? `${l.productId}:${i}`} className="grid grid-cols-2 gap-2 p-3 md:grid-cols-[2rem_minmax(0,1fr)_6.5rem_7.5rem_11rem_8rem_2rem] md:items-start md:py-2">
                  <span className="hidden h-10 items-center justify-center text-sm text-slate-500 md:flex">{toBn(i + 1)}</span>
                  {/* আইটেম: নামের ঘর, নিচে কোড আর স্টক */}
                  <div className="col-span-2 flex min-w-0 items-start gap-2 md:col-span-1">
                    <span className="pt-2.5 text-sm text-slate-400 md:hidden">{toBn(i + 1)}.</span>
                    <div className="min-w-0 flex-1">
                      {swapIdx === i ? (
                        <div className="flex items-center gap-1.5">
                          <div className="min-w-0 flex-1">
                            <ProductPicker autoFocus className="input h-10" placeholder={tr("অন্য প্রোডাক্ট খুঁজুন...")} onPick={(p) => swapProduct(i, p)} />
                          </div>
                          <button type="button" className="btn-secondary h-10 px-2 text-sm" onClick={() => setSwapIdx(null)}>
                            {tr("বাতিল")}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="flex h-10 w-full items-center truncate rounded-xl border border-slate-200 bg-(--nx-surface) px-3 text-left text-[15px] font-medium hover:border-brand-500"
                          title={tr("চাপ দিয়ে অন্য প্রোডাক্ট বাছুন")}
                          onClick={() => setSwapIdx(i)}
                        >
                          <span className="truncate">{l.name}</span>
                        </button>
                      )}
                      <div className={`mt-0.5 px-1 text-xs ${over ? "text-red-600" : "text-slate-500"}`}>
                        {l.code && <>{l.code} · </>}
                        {l.isService ? tr("সার্ভিস") : <>{tr("স্টক")} {qtyText(l.stock + oldQty(l.productId))} {tr(l.unit ?? "")}{over && tr(" (স্টকের চেয়ে বেশি)")}</>}
                      </div>
                    </div>
                    <button className="flex h-10 w-8 shrink-0 items-center justify-center text-slate-400 hover:text-red-600 md:hidden" onClick={() => update({ lines: d.lines.filter((_, j) => j !== i) })} title={tr("বাদ দিন")} aria-label={tr("বাদ দিন")}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <label className="block text-xs text-slate-500">
                    <span className="mb-0.5 block md:hidden">{tr("পরিমাণ")}</span>
                    <input className="input h-10 text-right" inputMode="decimal" value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value })} onFocus={(e) => e.target.select()} aria-label={tr("পরিমাণ")} />
                  </label>
                  <label className="block text-xs text-slate-500">
                    <span className="mb-0.5 block md:hidden">{tr("দাম")}</span>
                    <input className={`input h-10 text-right ${belowCost[i] ? "border-amber-500 bg-amber-50" : ""}`} inputMode="decimal" value={l.price} onChange={(e) => setLine(i, { price: e.target.value })} onFocus={(e) => e.target.select()} aria-label={tr("দাম")} />
                    {belowCost[i] && <span className="mt-0.5 block text-[11px] leading-tight text-amber-700">{tr("কেনা দামের চেয়ে কম")}</span>}
                  </label>
                  {/* ছাড়: শতাংশ আর টাকা পাশাপাশি, একটা লিখলে অন্যটা হিসাব হয় */}
                  <div className="col-span-2 text-xs text-slate-500 md:col-span-1">
                    <span className="mb-0.5 block md:hidden">{tr("ছাড়")}</span>
                    <div className="flex h-10 overflow-hidden rounded-xl border border-slate-300 bg-(--nx-surface) focus-within:border-brand-600">
                      <input
                        className="w-0 min-w-0 flex-1 bg-transparent px-2 text-right text-sm text-slate-900 outline-none"
                        inputMode="decimal"
                        placeholder="0"
                        value={l.discPct ?? (() => {
                          const base = items[i].qty * items[i].price;
                          const p = base > 0 ? (items[i].discount * 100) / base : 0;
                          return p ? String(Math.round(p * 100) / 100) : "";
                        })()}
                        onChange={(e) => setLine(i, { discPct: e.target.value })}
                        onFocus={(e) => e.target.select()}
                        aria-label={tr("ছাড় শতাংশে")}
                      />
                      <span className="flex items-center bg-slate-100 px-1.5 text-xs font-semibold text-slate-600">%</span>
                      <span className="flex items-center border-l border-slate-200 bg-slate-100 px-1.5 text-xs font-semibold text-slate-600">৳</span>
                      <input
                        className="w-0 min-w-0 flex-1 bg-transparent px-2 text-right text-sm text-slate-900 outline-none"
                        inputMode="decimal"
                        placeholder="0"
                        value={l.discount}
                        onChange={(e) => setLine(i, { discount: e.target.value })}
                        onFocus={(e) => e.target.select()}
                        aria-label={tr("ছাড় টাকায়")}
                      />
                    </div>
                  </div>
                  <div className="col-span-2 text-xs text-slate-500 md:col-span-1">
                    <span className="mb-0.5 block md:hidden">{tr("মোট দাম")}</span>
                    <div className="flex h-10 items-center justify-end rounded-xl border border-slate-200 bg-slate-50 px-3 text-[15px] font-semibold text-slate-900">{tk(lineTotal(items[i]))}</div>
                  </div>
                  <button className="hidden h-10 items-center justify-center text-slate-400 hover:text-red-600 md:flex" onClick={() => update({ lines: d.lines.filter((_, j) => j !== i) })} title={tr("বাদ দিন")} aria-label={tr("বাদ দিন")}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
            {entryRow}
            {picks}
            <div className="flex items-center justify-between rounded-b-2xl bg-slate-50 px-3 py-2 text-sm">
              <span className="text-slate-500">{tr("{0}টা আইটেম", toBn(d.lines.length))}</span>
              <span className="font-semibold">{tk(subtotal)}</span>
            </div>
          </div>
        )}
      </div>
      {stockWarn && (
        <p className={`text-sm ${blockNoStock && !quote && !order ? "text-red-600" : "text-amber-700"}`}>
          {blockNoStock && !quote && !order ? tr("কিছু প্রোডাক্ট স্টকে নেই বা কম আছে। দোকানের সেটিংসে এমন বিক্রি বন্ধ, তাই সেভ হবে না।") : tr("কিছু প্রোডাক্ট স্টকের চেয়ে বেশি বিক্রি হচ্ছে। সেভ করা যাবে, কিন্তু স্টক মাইনাসে যাবে।")}
        </p>
      )}

      {/* নিচে: বাঁয়ে টাকা নেওয়া, ডানে হিসাব */}
      <div className="card grid gap-6 p-4 lg:grid-cols-2 lg:p-5">
        {quote ? (
          <p className="self-center text-sm text-slate-500">{tr("কোটেশনে টাকা নেওয়া হয় না। কাস্টমার রাজি হলে কোটেশনের পাতা থেকে বিক্রিতে নিন।")}</p>
        ) : (
          <div className="space-y-2">
            <div className="label">{order ? tr("অগ্রিম (ঐচ্ছিক)") : tr("টাকা নেওয়া")}</div>
            <div className="space-y-2 rounded-xl bg-slate-50 p-3">
              {pays.map((p, i) => (
                <div key={i} className="flex gap-2">
                  <select className="input h-10 w-36 shrink-0" value={p.method} onChange={(e) => setPay(i, { method: e.target.value })}>
                    {PAYMENT_METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                  </select>
                  <input className="input h-10 text-right" inputMode="decimal" value={p.amount} placeholder={tr("০")} onChange={(e) => setPay(i, { amount: e.target.value })} />
                  {d.paidTouched && d.payments.length > 1 && (
                    <button className="px-1 text-slate-400 hover:text-red-600" onClick={() => update({ payments: d.payments.filter((_, j) => j !== i) })} title={tr("বাদ দিন")}>✕</button>
                  )}
                </div>
              ))}
              {!order && <div className="flex flex-wrap items-center gap-1">
                <button className="text-sm text-brand-700" onClick={() => update({ paidTouched: true, payments: [...pays, { method: "bkash", amount: "" }] })}>
                  {tr("+ আরেক মাধ্যমে")}
                </button>
                <span className="ml-auto flex gap-1">
                  {quick.map((n) => (
                    <button key={n} className="rounded-md bg-(--nx-surface) px-2 py-0.5 text-sm shadow-sm" onClick={() => update({ paidTouched: true, payments: [{ method: "cash", amount: moneyInput(n) }] })}>
                      {tk(n)}
                    </button>
                  ))}
                </span>
              </div>}
            </div>
            {!order && d.party && t.due > 0 && <p className="text-xs text-slate-500">{tr("সেভের পর")} {d.party.name}{tr("-এর")} {balanceText(d.party.balance + t.due)}</p>}
          </div>
        )}

        <div className="space-y-2.5">
          <Row label={tr("মোট")}>{tk(subtotal)}</Row>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600">{tr("ছাড়")}</span>
            <div className="flex">
              <input className="input h-9 w-28 rounded-r-none text-right" inputMode="decimal" value={d.discount} onChange={(e) => update({ discount: e.target.value })} placeholder={tr("০")} />
              <div className="flex overflow-hidden rounded-r-xl border border-l-0 border-slate-300 text-sm">
                <button className={`px-2.5 ${!d.discountPct ? "bg-brand-600 text-ink-900" : "bg-(--nx-surface) text-slate-600"}`} onClick={() => update({ discountPct: false })}>{tr("৳")}</button>
                <button className={`px-2.5 ${d.discountPct ? "bg-brand-600 text-ink-900" : "bg-(--nx-surface) text-slate-600"}`} onClick={() => update({ discountPct: true })}>%</button>
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600">{tr("ডেলিভারি চার্জ")}</span>
            <input className="input h-9 w-[9.5rem] text-right" inputMode="decimal" value={d.delivery} onChange={(e) => update({ delivery: e.target.value })} placeholder={tr("০")} />
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-xl font-bold">
            <span>{tr("সর্বমোট")}</span>
            <span>{tk(t.total)}</span>
          </div>
          {adv > 0 && <Row label={tr("অর্ডারের অগ্রিম থেকে")}>{tk(adv)}</Row>}
          {order && (
            <>
              <Row label={tr("অগ্রিম")}>{tk(t.paid)}</Row>
              <Row label={tr("মাল দেওয়ার সময় নিতে হবে")}>{tk(t.due)}</Row>
            </>
          )}
          {!quote && !order && (
            <>
              <Row label={tr("জমা")}>{tk(t.paid - adv)}</Row>
              {t.due > 0 && (
                <div className="flex justify-between rounded-lg bg-amber-50 px-3 py-2 font-semibold text-amber-800">
                  <span>{tr("বাকি")}</span>
                  <span>{tk(t.due)}</span>
                </div>
              )}
              {t.change > 0 && (
                <div className="flex justify-between rounded-lg bg-brand-50 px-3 py-2 font-semibold text-brand-700">
                  <span>{tr("ফেরত দিন")}</span>
                  <span>{tk(t.change)}</span>
                </div>
              )}
            </>
          )}
          {/* পুরো বিলের লাভ, হিসাবের একদম নিচে (HishabPati-র মতো, চানচলের চাওয়া) */}
          {profit !== null && (
            <div className="flex items-start justify-between gap-3 border-t border-dashed border-slate-200 pt-2.5">
              <span>
                <span className="block font-semibold text-slate-700">{tr("মোট লাভ")}</span>
                <span className="block text-xs text-slate-500">{tr("(গড় কেনা দামে)")}</span>
              </span>
              <span className={`money text-lg font-bold ${profit < 0 ? "text-red-600" : "text-brand-700"}`}>{profit < 0 ? `-${tk(-profit)}` : tk(profit)}</span>
            </div>
          )}
        </div>
      </div>

      <div>
        <textarea className="input min-h-20" maxLength={250} placeholder={tr("নোট (ঐচ্ছিক)")} value={d.note} onChange={(e) => update({ note: e.target.value })} />
        <div className="mt-1 text-right text-xs text-slate-400">{toBn(d.note.length)}/{toBn(250)}</div>
      </div>

      {status.kind === "failed" && (
        <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          <div className="font-medium">{quote ? tr("কোটেশন সেভ হয়নি") : order ? tr("অর্ডার সেভ হয়নি") : edit ? tr("এডিট সেভ হয়নি") : tr("বিক্রি সেভ হয়নি")}</div>
          <div>{status.error}</div>
          {status.network && <div className="mt-1">{tr("ড্রাফট এই ফোন/কম্পিউটারে রাখা আছে, কিছু হারায়নি। আবার চেষ্টা করুন; দুইবার সেভ হবে না।")}</div>}
        </div>
      )}

      <div className={`grid ${edit ? "grid-cols-2" : "grid-cols-3"} gap-2 sm:flex sm:justify-end`}>
        {!edit && <button className="btn-secondary px-5 py-3" disabled={busy} onClick={() => save(false, true)}>{tr("সেভ ও নতুন")}</button>}
        <button className="btn-secondary px-5 py-3" disabled={busy} onClick={() => save(true)}>{tr("সেভ ও প্রিন্ট")}</button>
        <button className="btn-primary px-8 py-3" disabled={busy} onClick={() => save(false)}>
          {busy ? tr("সেভ হচ্ছে...") : status.kind === "failed" ? tr("আবার চেষ্টা") : tr("সেভ")}
        </button>
      </div>
    </div>
  );
}

// পাশাপাশি দুই-তিনটা বোতাম, একটা বাছা
function Seg({ options }: { options: [string, boolean, () => void][] }) {
  return (
    <div className="flex h-[42px] overflow-hidden rounded-xl border border-slate-300 text-sm">
      {options.map(([label, on, fn]) => (
        <button key={label} type="button" className={`px-4 ${on ? "bg-brand-600 font-medium text-ink-900" : "bg-(--nx-surface) text-slate-600"}`} onClick={fn}>
          {label}
        </button>
      ))}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between">
      <span className="text-slate-600">{label}</span>
      <span className="font-medium">{children}</span>
    </div>
  );
}
