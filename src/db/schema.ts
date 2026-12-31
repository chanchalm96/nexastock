import {
  pgTable,
  uuid,
  text,
  integer,
  bigint,
  boolean,
  timestamp,
  date,
  numeric,
  jsonb,
  primaryKey,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/*
 * সব টাকার অংক পয়সায় (integer) রাখা হয়: ১২৫.৫০ টাকা = 12550।
 * পরিমাণ (qty) numeric(14,3), তাই ০.৫ কেজিও রাখা যায়।
 * প্রায় প্রতিটা টেবিলে shop_id আছে; প্রতিটা কোয়েরি shop_id দিয়ে ফিল্টার করতে হবে।
 */

const money = (name: string) => bigint(name, { mode: "number" }).notNull().default(0);
const qty = (name: string) => numeric(name, { precision: 14, scale: 3, mode: "number" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

// ---------- দোকান, ইউজার, সেশন ----------

export const shops = pgTable("shops", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  businessType: text("business_type").notNull().default("general"),
  phone: text("phone"),
  address: text("address"),
  // সাবস্ক্রিপশন
  plan: text("plan").notNull().default("trial"),
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
  paidUntil: timestamp("paid_until", { withTimezone: true }),
  // সুপার অ্যাডমিন দোকান বন্ধ করলে (লগইন হয় না, ডাটা থাকে); আর অ্যাডমিনের নিজের নোট
  suspendedAt: timestamp("suspended_at", { withTimezone: true }),
  adminNote: text("admin_note"),
  // প্রিন্ট ও অন্যান্য সেটিং
  settings: jsonb("settings").$type<ShopSettings>().notNull().default({}),
  createdAt: createdAt(),
});

export type LogoCrop = { x: number; y: number; w: number; h: number };

export type ShopSettings = {
  printSize?: "58mm" | "80mm" | "a5" | "a4";
  defaultLowStock?: number | null; // প্রোডাক্টে আলাদা করে না দিলে এর চেয়ে কম হলে "কম স্টক"
  invoiceFooter?: string;
  invoiceTerms?: string; // রসিদে শর্ত (কয়েক লাইন)
  showSignature?: boolean; // রসিদে স্বাক্ষরের জায়গা
  banglaDigits?: boolean;
  paymentMethods?: string[];
  logoCrop?: LogoCrop | null;
  allowBelowCost?: boolean;
  staffSeeCost?: boolean;
  blockNoStock?: boolean; // স্টকের চেয়ে বেশি বিক্রি আটকাবে কিনা (ডিফল্ট না, তখন শুধু সতর্কতা), শুধু মালিক বদলায় // কর্মচারী কেনা দাম দেখবে কিনা (না দিলে = হ্যাঁ), শুধু মালিক বদলায় // কেনা দামের চেয়ে কমে বিক্রি চলবে কিনা (ডিফল্ট না) // দোকানের ছবি: রসিদের লোগোর কোন বর্গ অংশ (০-১ ভাগে)
  modelGroups?: string[]; // একসাথে চলে এমন মডেল, প্রতি লাইনে একটা দল ("MT15, R15, R15M"); না থাকলে দোকানের ধরনের ডিফল্ট
};

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  phone: text("phone").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  // পাসওয়ার্ড ভুলে গেলে নিজে ফেরত পাওয়ার কোড (bcrypt হ্যাশ); একবার ব্যবহারে মুছে যায়
  recoveryHash: text("recovery_hash"),
  createdAt: createdAt(),
});

// সুপার অ্যাডমিন: দোকান ছাড়া আলাদা লগইন (ইমেইল + পাসওয়ার্ড)।
// সারি ডাটাবেসে হাতে বসানো হয় setup_until সহ; সেই সময়ের মধ্যে /admin/setup-এ মালিক নিজে পাসওয়ার্ড দেয়।
export const superAdmins = pgTable("super_admins", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(), // ছোট হাতের অক্ষরে
  passwordHash: text("password_hash"),
  setupUntil: timestamp("setup_until", { withTimezone: true }),
  createdAt: createdAt(),
});

export const adminSessions = pgTable(
  "admin_sessions",
  {
    id: text("id").primaryKey(), // কুকির টোকেনের sha256
    adminId: uuid("admin_id").notNull().references(() => superAdmins.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("admin_sessions_admin_idx").on(t.adminId)],
);

// খাতার লেখা বা দোকানদারের নিজের নাম, যেটা মালিক কোনো প্রোডাক্টের সাথে মিলিয়েছে। পরেরবার সেটা নিজে মেলে।
export const productAliases = pgTable(
  "product_aliases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    alias: text("alias").notNull(), // ছোট হাতের, বাড়তি ফাঁকা বাদ
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    uses: integer("uses").notNull().default(1),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("product_aliases_shop_alias").on(t.shopId, t.alias), index("product_aliases_product").on(t.productId)],
);

// রসিদের লোগো আলাদা টেবিলে, যাতে প্রতিটা পেজে দোকানের তথ্যের সাথে ছবি না আসে
export const shopLogos = pgTable("shop_logos", {
  shopId: uuid("shop_id").primaryKey().references(() => shops.id, { onDelete: "cascade" }),
  data: text("data").notNull(), // data:image/...;base64 (ছোট করা, সর্বোচ্চ ~১৫০ KB)
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// প্রোডাক্টের ছবি আলাদা টেবিলে, যাতে তালিকা আর ক্যাশ ভারী না হয়
export const productImages = pgTable("product_images", {
  productId: uuid("product_id").primaryKey().references(() => products.id, { onDelete: "cascade" }),
  shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
  data: text("data").notNull(), // data:image/...;base64, ব্রাউজারে ছোট করা
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const shopMembers = pgTable(
  "shop_members",
  {
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    role: text("role").$type<Role>().notNull().default("staff"),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.shopId, t.userId] })],
);

export type Role = "owner" | "manager" | "staff";

export const sessions = pgTable(
  "sessions",
  {
    // কুকিতে আসল টোকেন থাকে, এখানে তার sha256 হ্যাশ
    id: text("id").primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    shopId: uuid("shop_id").references(() => shops.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

// ইনভয়েস, বিল, রসিদ নম্বরের কাউন্টার (দোকান অনুযায়ী আলাদা)
export const counters = pgTable(
  "counters",
  {
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    value: integer("value").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.shopId, t.kind] })],
);

// ---------- প্রোডাক্ট ----------

// দোকান অনুযায়ী বাড়তি ঘর (পার্টস নম্বর, বাইক মডেল, সাইজ, রং, ব্যাচ, মেয়াদ...)
export const productFields = pgTable(
  "product_fields",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    label: text("label").notNull(),
    type: text("type").$type<FieldType>().notNull().default("text"),
    options: jsonb("options").$type<string[]>(),
    searchable: boolean("searchable").notNull().default(true),
    showInList: boolean("show_in_list").notNull().default(true),
    sort: integer("sort").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("product_fields_shop_key").on(t.shopId, t.key)],
);

export type FieldType = "text" | "number" | "date" | "select";

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("categories_shop_name").on(t.shopId, t.name)],
);

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code"),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    unit: text("unit").notNull().default("পিস"),
    purchasePrice: money("purchase_price"), // শেষ কেনা দাম
    avgCost: money("avg_cost"), // গড় কেনা দাম, লাভ হিসাবে ব্যবহার হয়
    salePrice: money("sale_price"),
    wholesalePrice: bigint("wholesale_price", { mode: "number" }), // পাইকারি দাম (না থাকলে বিক্রি দাম)
    mrp: bigint("mrp", { mode: "number" }), // গায়ে লেখা দাম, শুধু দেখানোর জন্য
    // প্রতি পিসে ছাড়: discount_pct হলে শতাংশের ১০০ গুণ (৫% = 500), না হলে পয়সা
    discount: bigint("discount", { mode: "number" }),
    discountPct: boolean("discount_pct").notNull().default(false),
    stock: qty("stock").notNull().default(0),
    lowStock: qty("low_stock"),
    attributes: jsonb("attributes").$type<Record<string, string>>().notNull().default({}),
    searchText: text("search_text").notNull().default(""),
    isService: boolean("is_service").notNull().default(false),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  (t) => [
    index("products_shop_idx").on(t.shopId),
    uniqueIndex("products_shop_code").on(t.shopId, t.code).where(sql`${t.code} is not null`),
  ],
);

// প্রতিটা স্টক পরিবর্তনের রেকর্ড (কখনো মোছা হয় না)
export const stockMoves = pgTable(
  "stock_moves",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    qty: qty("qty").notNull(), // + বাড়ে, - কমে
    kind: text("kind").$type<StockKind>().notNull(),
    refId: uuid("ref_id"),
    unitCost: money("unit_cost"),
    note: text("note"),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("stock_moves_product_idx").on(t.productId, t.createdAt)],
);

export type StockKind = "opening" | "sale" | "sale_return" | "purchase" | "purchase_return" | "adjust";

// ---------- পার্টি (কাস্টমার, সাপ্লায়ার) ও বাকির খাতা ----------

export const parties = pgTable(
  "parties",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    type: text("type").$type<"customer" | "supplier">().notNull(),
    name: text("name").notNull(),
    phone: text("phone"),
    address: text("address"),
    email: text("email"),
    category: text("category"), // দোকানের নিজের ভাগ: খুচরা, পাইকারি, মেকানিক...
    promiseDate: date("promise_date"), // কাস্টমার কবে বাকি দেবে বলেছে (সেদিন খবরের ঘণ্টায় মনে করায়)
    // + মানে আমরা পার্টির কাছে পাব (পাওনা/Receivable); - মানে আমরা দেব (দেনা/Payable)
    balance: bigint("balance", { mode: "number" }).notNull().default(0),
    searchText: text("search_text").notNull().default(""),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("parties_shop_idx").on(t.shopId, t.type)],
);

export const partyLedger = pgTable(
  "party_ledger",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    partyId: uuid("party_id").notNull().references(() => parties.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    kind: text("kind").$type<LedgerKind>().notNull(),
    refId: uuid("ref_id"),
    // ব্যালান্সে প্রভাব: + পাওনা বাড়ে / দেনা কমে, - উল্টো
    amount: bigint("amount", { mode: "number" }).notNull(),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("party_ledger_party_idx").on(t.partyId, t.date)],
);

export type LedgerKind =
  | "opening"
  | "sale"
  | "sale_return"
  | "collection"
  | "purchase"
  | "purchase_return"
  | "supplier_payment"
  | "order_advance" // অর্ডারের অগ্রিম (কাস্টমার দিলে -, সাপ্লায়ারকে দিলে +)
  | "advance_used" // অগ্রিম বিক্রি/কেনায় কাটা গেল
  | "adjust";

// ---------- বিক্রি ----------

export const sales = pgTable(
  "sales",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    invoiceNo: integer("invoice_no").notNull(),
    date: date("date").notNull(),
    partyId: uuid("party_id").references(() => parties.id, { onDelete: "set null" }),
    customerName: text("customer_name"), // নগদ বিক্রিতে খালি নাম/ফোন রাখা যায়
    subtotal: money("subtotal"),
    discount: money("discount"),
    deliveryFee: money("delivery_fee"),
    total: money("total"),
    paid: money("paid"),
    due: money("due"),
    costTotal: money("cost_total"),
    returnedTotal: money("returned_total"),
    salesOrderId: uuid("sales_order_id"), // অর্ডার থেকে এলে
    advanceUsed: money("advance_used"), // অর্ডারের অগ্রিম থেকে কাটা (paid-এর ভেতরে)
    note: text("note"),
    clientKey: uuid("client_key").notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    // বাতিল করা বিক্রি মোছা হয় না; উল্টো এন্ট্রি দিয়ে হিসাব ফেরানো হয়
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidedBy: uuid("voided_by").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    uniqueIndex("sales_shop_invoice").on(t.shopId, t.invoiceNo),
    uniqueIndex("sales_shop_client_key").on(t.shopId, t.clientKey),
    index("sales_shop_date").on(t.shopId, t.date),
  ],
);

export const saleItems = pgTable(
  "sale_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    saleId: uuid("sale_id").notNull().references(() => sales.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    unit: text("unit"),
    qty: qty("qty").notNull(),
    price: money("price"),
    discount: money("discount"),
    total: money("total"),
    unitCost: money("unit_cost"),
    returnedQty: qty("returned_qty").notNull().default(0),
  },
  (t) => [index("sale_items_sale_idx").on(t.saleId)],
);

// কোটেশন: দাম জানানো, স্টক বা হিসাবে কিছু বদলায় না; পরে বিক্রিতে রূপান্তর করা যায়
export type QuotationStatus = "open" | "converted" | "cancelled";

export const quotations = pgTable(
  "quotations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    quoteNo: integer("quote_no").notNull(),
    date: date("date").notNull(),
    validUntil: date("valid_until"),
    partyId: uuid("party_id").references(() => parties.id, { onDelete: "set null" }),
    customerName: text("customer_name"),
    subtotal: money("subtotal"),
    discount: money("discount"),
    deliveryFee: money("delivery_fee"),
    total: money("total"),
    note: text("note"),
    status: text("status").$type<QuotationStatus>().notNull().default("open"),
    saleId: uuid("sale_id").references(() => sales.id, { onDelete: "set null" }),
    clientKey: uuid("client_key").notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("quotations_shop_no").on(t.shopId, t.quoteNo),
    uniqueIndex("quotations_shop_client_key").on(t.shopId, t.clientKey),
    index("quotations_shop_date").on(t.shopId, t.date),
  ],
);

export const quotationItems = pgTable(
  "quotation_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    quotationId: uuid("quotation_id").notNull().references(() => quotations.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    unit: text("unit"),
    qty: qty("qty").notNull(),
    price: money("price"),
    discount: money("discount"),
    total: money("total"),
  },
  (t) => [index("quotation_items_quote_idx").on(t.quotationId)],
);

export const saleReturns = pgTable(
  "sale_returns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    returnNo: integer("return_no").notNull(),
    date: date("date").notNull(),
    saleId: uuid("sale_id").references(() => sales.id, { onDelete: "set null" }),
    partyId: uuid("party_id").references(() => parties.id, { onDelete: "set null" }),
    total: money("total"),
    refund: money("refund"), // নগদ ফেরত দেওয়া হলো
    dueAdjusted: money("due_adjusted"), // কাস্টমারের বাকি থেকে কাটা হলো
    costTotal: money("cost_total"),
    note: text("note"),
    clientKey: uuid("client_key").notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("sale_returns_shop_no").on(t.shopId, t.returnNo),
    uniqueIndex("sale_returns_client_key").on(t.shopId, t.clientKey),
  ],
);

export const saleReturnItems = pgTable("sale_return_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
  returnId: uuid("return_id").notNull().references(() => saleReturns.id, { onDelete: "cascade" }),
  saleItemId: uuid("sale_item_id").references(() => saleItems.id, { onDelete: "set null" }),
  productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  qty: qty("qty").notNull(),
  price: money("price"),
  total: money("total"),
  unitCost: money("unit_cost"),
});

// ---------- কেনা ----------

export const purchases = pgTable(
  "purchases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    billNo: integer("bill_no").notNull(),
    supplierBillNo: text("supplier_bill_no"),
    date: date("date").notNull(),
    partyId: uuid("party_id").notNull().references(() => parties.id),
    subtotal: money("subtotal"),
    discount: money("discount"),
    total: money("total"),
    paid: money("paid"),
    due: money("due"),
    purchaseOrderId: uuid("purchase_order_id"), // অর্ডার থেকে এলে
    advanceUsed: money("advance_used"), // সাপ্লায়ারকে দেওয়া অগ্রিম থেকে কাটা (paid-এর ভেতরে)
    note: text("note"),
    clientKey: uuid("client_key").notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidedBy: uuid("voided_by").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    uniqueIndex("purchases_shop_bill").on(t.shopId, t.billNo),
    uniqueIndex("purchases_client_key").on(t.shopId, t.clientKey),
    index("purchases_shop_date").on(t.shopId, t.date),
  ],
);

export const purchaseItems = pgTable("purchase_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
  purchaseId: uuid("purchase_id").notNull().references(() => purchases.id, { onDelete: "cascade" }),
  productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  qty: qty("qty").notNull(),
  price: money("price"),
  salePrice: money("sale_price"),
  total: money("total"),
});

// সাপ্লায়ারকে মাল ফেরত দেওয়া: স্টক কমে, টাকা ফেরত পাওয়া যায় বা দেনা কমে
export const purchaseReturns = pgTable(
  "purchase_returns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    returnNo: integer("return_no").notNull(),
    date: date("date").notNull(),
    partyId: uuid("party_id").notNull().references(() => parties.id),
    total: money("total"),
    refund: money("refund"), // সাপ্লায়ার নগদ ফেরত দিল
    dueAdjusted: money("due_adjusted"), // সাপ্লায়ারের দেনা থেকে কাটা হলো
    refundMethod: text("refund_method").notNull().default("cash"),
    note: text("note"),
    clientKey: uuid("client_key").notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("purchase_returns_shop_no").on(t.shopId, t.returnNo),
    uniqueIndex("purchase_returns_client_key").on(t.shopId, t.clientKey),
    index("purchase_returns_shop_date").on(t.shopId, t.date),
  ],
);

export const purchaseReturnItems = pgTable("purchase_return_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
  returnId: uuid("return_id").notNull().references(() => purchaseReturns.id, { onDelete: "cascade" }),
  productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  qty: qty("qty").notNull(),
  price: money("price"),
  total: money("total"),
  unitCost: money("unit_cost"), // ফেরতের সময়ের গড় কেনা দাম
});

// ---------- টাকার লেনদেন (ক্যাশ বই) ----------

// প্রতিটা টাকা ঢোকা/বের হওয়া এখানে একটা সারি। হাতে নগদ = cash মেথডের in - out।
export const cashEntries = pgTable(
  "cash_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    method: text("method").notNull().default("cash"),
    direction: text("direction").$type<"in" | "out">().notNull(),
    amount: money("amount"),
    kind: text("kind").$type<CashKind>().notNull(),
    refId: uuid("ref_id"),
    partyId: uuid("party_id").references(() => parties.id, { onDelete: "set null" }),
    note: text("note"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("cash_entries_shop_date").on(t.shopId, t.date)],
);

export type CashKind =
  | "sale"
  | "sale_return"
  | "collection"
  | "purchase"
  | "purchase_return"
  | "supplier_payment"
  | "expense"
  | "order_advance"
  | "adjust";

// বাকি আদায় (কাস্টমার থেকে) ও বাকি শোধ (সাপ্লায়ারকে)
export const partyPayments = pgTable(
  "party_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    receiptNo: integer("receipt_no").notNull(),
    date: date("date").notNull(),
    partyId: uuid("party_id").notNull().references(() => parties.id),
    direction: text("direction").$type<"in" | "out">().notNull(),
    amount: money("amount"),
    discount: money("discount"),
    method: text("method").notNull().default("cash"),
    note: text("note"),
    clientKey: uuid("client_key").notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("party_payments_client_key").on(t.shopId, t.clientKey)],
);

// ---------- খরচ ----------

export const expenseCategories = pgTable(
  "expense_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("expense_categories_shop_name").on(t.shopId, t.name)],
);

export const expenses = pgTable(
  "expenses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    categoryId: uuid("category_id").references(() => expenseCategories.id, { onDelete: "set null" }),
    amount: money("amount"),
    method: text("method").notNull().default("cash"),
    note: text("note"),
    clientKey: uuid("client_key").notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidedBy: uuid("voided_by").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    index("expenses_shop_date").on(t.shopId, t.date),
    uniqueIndex("expenses_client_key").on(t.shopId, t.clientKey),
  ],
);

// ---------- সাবস্ক্রিপশন পেমেন্ট ----------

export const subscriptionPayments = pgTable("subscription_payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
  plan: text("plan").notNull(),
  months: integer("months").notNull(),
  amount: money("amount"),
  method: text("method"),
  reference: text("reference"),
  paidUntil: timestamp("paid_until", { withTimezone: true }).notNull(),
  recordedBy: uuid("recorded_by").references(() => users.id, { onDelete: "set null" }),
  recordedByAdmin: uuid("recorded_by_admin").references(() => superAdmins.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

// ---------- সেলস অর্ডার আর পারচেজ অর্ডার ----------
// অর্ডারে স্টক বা হিসাব বদলায় না (শুধু অগ্রিম টাকা)। মাল দিলে/পেলে বিক্রি বা কেনা হয়, তখন done_qty বাড়ে।

export type OrderKind = "sale" | "purchase";
export type OrderStatus = "open" | "partial" | "done" | "cancelled";

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    kind: text("kind").$type<OrderKind>().notNull(),
    orderNo: integer("order_no").notNull(),
    date: date("date").notNull(),
    dueDate: date("due_date"), // কবে মাল দেওয়া/পাওয়ার কথা
    partyId: uuid("party_id").references(() => parties.id, { onDelete: "set null" }),
    customerName: text("customer_name"),
    subtotal: money("subtotal"),
    discount: money("discount"),
    deliveryFee: money("delivery_fee"),
    total: money("total"),
    advance: money("advance"), // অগ্রিম নেওয়া/দেওয়া
    advanceMethod: text("advance_method"),
    advanceUsed: money("advance_used"), // বিক্রি/কেনায় কাটা
    advanceRefunded: money("advance_refunded"), // বাতিলের সময় ফেরত
    status: text("status").$type<OrderStatus>().notNull().default("open"),
    note: text("note"),
    clientKey: uuid("client_key").notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("orders_shop_kind_no").on(t.shopId, t.kind, t.orderNo),
    uniqueIndex("orders_shop_client_key").on(t.shopId, t.clientKey),
    index("orders_shop_kind_date").on(t.shopId, t.kind, t.date),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    unit: text("unit"),
    qty: qty("qty").notNull(),
    doneQty: qty("done_qty").notNull().default(0), // দেওয়া/পাওয়া হয়েছে
    price: money("price"),
    discount: money("discount"),
    total: money("total"),
  },
  (t) => [index("order_items_order_idx").on(t.orderId), index("order_items_shop_product").on(t.shopId, t.productId)],
);

// ---------- কে কখন কী বদলাল (মালিক দেখে) ----------
export const activityLog = pgTable(
  "activity_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(), // sale_void, sale_edit, stock_adjust, price_change ...
    refId: uuid("ref_id"),
    summary: text("summary").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("activity_log_shop_idx").on(t.shopId, t.createdAt)],
);

// ---------- দিনশেষে নগদ গুনে মেলানো ----------
export const cashCounts = pgTable(
  "cash_counts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    method: text("method").notNull().default("cash"),
    expected: money("expected"), // হিসাবে যত থাকার কথা
    counted: money("counted"), // গুনে যত পাওয়া গেল
    diff: bigint("diff", { mode: "number" }).notNull().default(0), // counted - expected
    adjusted: boolean("adjusted").notNull().default(false), // পার্থক্য হিসাবে বসানো হয়েছে কিনা
    note: text("note"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("cash_counts_shop_idx").on(t.shopId, t.date)],
);

// রসিদে দেখানোর জন্য দোকানের বিকাশ/নগদ/Bangla QR-এর ছবি (দোকান নিজে দেয়)
export const shopQr = pgTable("shop_qr", {
  shopId: uuid("shop_id").primaryKey().references(() => shops.id, { onDelete: "cascade" }),
  data: text("data").notNull(), // data:image/... (ছোট করা)
  label: text("label"), // যেমন "বিকাশ মার্চেন্ট 01XXXXXXXXX"
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
