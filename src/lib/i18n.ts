// ভাষা: বাংলা (মূল) আর ইংরেজি। সব লেখা বাংলায় লেখা হয়; ইংরেজিতে দেখাতে t() অভিধান (i18n-en.json) থেকে খোঁজে।
// সার্ভারে ভাষা আসে কুকি থেকে (i18n-server.ts), ব্রাউজারে I18nProvider থেকে।
import EN from "./i18n-en.json";

export type Lang = "bn" | "en";
export const LANG_COOKIE = "nx_lang";
export const THEME_COOKIE = "nx_theme";

const dict = EN as Record<string, string>;
let clientLang: Lang = "bn";
let resolver: (() => Lang | undefined) | null = null;

export function parseLang(v: string | undefined | null): Lang {
  return v === "en" ? "en" : "bn";
}

export function setLangResolver(fn: () => Lang | undefined) {
  resolver = fn;
}

export function setClientLang(l: Lang) {
  clientLang = l;
}

export function curLang(): Lang {
  return resolver?.() ?? clientLang;
}

// t("বাংলা লেখা") বা t("{0}টা বিক্রি", n): ইংরেজি হলে অভিধান থেকে, না পেলে বাংলাই
export function t(s: string, ...args: unknown[]): string {
  const en = curLang() === "en";
  // ইংরেজিতে অভিধানে না থাকলে অন্তত বাংলা অঙ্কগুলো ইংরেজি হয় (যেমন "১." -> "1.")
  let out = en ? (dict[s] ?? s.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)))) : s;
  for (let i = 0; i < args.length; i++) out = out.split(`{${i}}`).join(String(args[i]));
  return out;
}

export function hasTranslation(s: string) {
  return s in dict;
}

// ফাইলের শুরুতে লেখা লেবেলগুলো (মেনু, ধরন, তালিকা) পড়ার সময়ই অনুবাদ হয়, তাই ভাষা বদলালে ঠিক থাকে
export function trMap<T extends object>(o: T): T {
  return new Proxy(o, {
    get(target, k) {
      const v = Reflect.get(target, k);
      return typeof v === "string" ? t(v) : v;
    },
  });
}

const LABEL_KEYS = new Set(["label", "group", "help", "title", "placeholder", "description"]);

export function trList<T extends object>(arr: T[]): T[] {
  return arr.map(
    (o) =>
      new Proxy(o, {
        get(target, k) {
          const v = Reflect.get(target, k);
          if (typeof k === "string" && LABEL_KEYS.has(k) && typeof v === "string") return t(v);
          if (k === "fields" && Array.isArray(v)) return trList(v);
          return v;
        },
      }),
  );
}

export function trArr(arr: string[]): string[] {
  return new Proxy(arr, {
    get(target, k) {
      const v = Reflect.get(target, k);
      return typeof k === "string" && /^\d+$/.test(k) && typeof v === "string" ? t(v) : v;
    },
  });
}
