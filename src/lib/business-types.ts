import { trList } from "./i18n";
import type { FieldType } from "@/db/schema";

// সাইন আপের সময় ব্যবসার ধরন বেছে নিলে এই ঘরগুলো নিজে থেকে চালু হয়।
// দোকানদার পরে সেটিংস থেকে ঘর যোগ, বাদ বা নাম বদল করতে পারে।
export type FieldPreset = { key: string; label: string; type: FieldType; searchable?: boolean; options?: string[] };

export type BusinessType = {
  id: string;
  label: string;
  fields: FieldPreset[];
  categories: string[];
  units?: string[];
};

export const BUSINESS_TYPES: BusinessType[] = trList([
  {
    id: "bike_parts",
    label: "বাইক / গাড়ির পার্টস",
    fields: [
      { key: "part_no", label: "পার্টস নম্বর", type: "text" },
      { key: "bike_model", label: "বাইক মডেল", type: "text" },
      { key: "brand", label: "ব্র্যান্ড", type: "text" },
      { key: "rack", label: "র‍্যাক নম্বর", type: "text", searchable: false },
    ],
    categories: ["ইঞ্জিন পার্টস", "ব্রেক", "ইলেকট্রিক", "বডি পার্টস", "চাকা ও টায়ার", "লুব্রিক্যান্ট"],
  },
  {
    id: "clothing",
    label: "কাপড় / ফ্যাশন",
    fields: [
      { key: "size", label: "সাইজ", type: "text" },
      { key: "color", label: "রং", type: "text" },
      { key: "brand", label: "ব্র্যান্ড", type: "text" },
    ],
    categories: ["শার্ট", "প্যান্ট", "শাড়ি", "থ্রি-পিস", "বাচ্চাদের"],
  },
  {
    id: "pharmacy",
    label: "ফার্মেসি",
    fields: [
      { key: "generic", label: "জেনেরিক নাম", type: "text" },
      { key: "company", label: "কোম্পানি", type: "text" },
      { key: "batch", label: "ব্যাচ নম্বর", type: "text" },
      { key: "expiry", label: "মেয়াদ শেষ", type: "date", searchable: false },
    ],
    categories: ["ট্যাবলেট", "ক্যাপসুল", "সিরাপ", "ইনজেকশন", "অন্যান্য"],
    units: ["পিস", "পাতা", "বক্স", "বোতল"],
  },
  {
    id: "grocery",
    label: "মুদি / সুপার শপ",
    fields: [{ key: "brand", label: "ব্র্যান্ড", type: "text" }],
    categories: ["চাল-ডাল", "তেল-মসলা", "পানীয়", "সাবান-শ্যাম্পু", "বিস্কুট-চানাচুর"],
    units: ["পিস", "কেজি", "লিটার", "প্যাকেট"],
  },
  {
    id: "electronics",
    label: "মোবাইল / ইলেকট্রনিক্স",
    fields: [
      { key: "brand", label: "ব্র্যান্ড", type: "text" },
      { key: "model", label: "মডেল", type: "text" },
      { key: "warranty", label: "ওয়ারেন্টি", type: "text", searchable: false },
    ],
    categories: ["মোবাইল", "এক্সেসরিজ", "চার্জার ও ক্যাবল", "ইলেকট্রনিক্স"],
  },
  {
    id: "hardware",
    label: "হার্ডওয়্যার / স্যানিটারি",
    fields: [
      { key: "brand", label: "ব্র্যান্ড", type: "text" },
      { key: "size", label: "সাইজ", type: "text" },
    ],
    categories: ["পাইপ ও ফিটিংস", "ইলেকট্রিক", "রং", "টুলস"],
    units: ["পিস", "ফুট", "কেজি", "সেট"],
  },
  {
    id: "general",
    label: "অন্যান্য / সাধারণ দোকান",
    fields: [],
    categories: [],
  },
])

export const DEFAULT_UNITS = ["পিস", "কেজি", "লিটার", "বক্স", "সেট", "জোড়া", "মিটার", "প্যাকেট"];

export const DEFAULT_EXPENSE_CATEGORIES = ["দোকান ভাড়া", "বিদ্যুৎ বিল", "কর্মচারীর বেতন", "নাস্তা", "যাতায়াত", "অন্যান্য"];

export const PAYMENT_METHODS: { id: string; label: string }[] = trList([
  { id: "cash", label: "ক্যাশ" },
  { id: "bkash", label: "বিকাশ" },
  { id: "nagad", label: "নগদ" },
  { id: "rocket", label: "রকেট" },
  { id: "card", label: "কার্ড" },
  { id: "bank", label: "ব্যাংক" },
])

export function methodLabel(id: string): string {
  return PAYMENT_METHODS.find((m) => m.id === id)?.label ?? id;
}

// কাস্টমার/সাপ্লায়ারের ক্যাটাগরির পরামর্শ; "মেকানিক" শুধু পার্টসের দোকানে। দোকান নিজের লেখাও দিতে পারে।
export function partyCategoryDefaults(businessTypeId: string): string[] {
  const base = ["খুচরা", "পাইকারি", "নিয়মিত"];
  return businessTypeId === "bike_parts" ? [...base, "মেকানিক"] : base;
}

export function businessType(id: string): BusinessType {
  return BUSINESS_TYPES.find((b) => b.id === id) ?? BUSINESS_TYPES[BUSINESS_TYPES.length - 1];
}
