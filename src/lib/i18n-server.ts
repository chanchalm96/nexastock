import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { AsyncLocalStorage } from "node:async_hooks";
import { LANG_COOKIE, THEME_COOKIE, parseLang, setLangResolver, type Lang } from "./i18n";

// এক রিকোয়েস্টের ভেতরে ভাষা মনে রাখা (সার্ভার কম্পোনেন্টে React cache, অ্যাকশন/রুটে AsyncLocalStorage)
const als = new AsyncLocalStorage<Lang>();
const store = cache(() => ({ lang: undefined as Lang | undefined }));

setLangResolver(() => {
  const a = als.getStore();
  if (a) return a;
  try {
    return store().lang;
  } catch {
    return undefined;
  }
});

export async function initLang(): Promise<Lang> {
  const s = store();
  if (!s.lang) s.lang = parseLang((await cookies()).get(LANG_COOKIE)?.value);
  // এই রিকোয়েস্টের বাকি কাজেও (অ্যাকশন, রুট) একই ভাষা থাকে
  if (als.getStore() !== s.lang) als.enterWith(s.lang);
  return s.lang;
}

export async function getTheme(): Promise<"light" | "dark"> {
  return (await cookies()).get(THEME_COOKIE)?.value === "dark" ? "dark" : "light";
}

// সার্ভার অ্যাকশন বা রুটের কাজ ব্যবহারকারীর ভাষায় চালানো
export async function withLang<T>(fn: () => Promise<T>): Promise<T> {
  const l = parseLang((await cookies()).get(LANG_COOKIE)?.value);
  store().lang = l;
  return als.run(l, fn);
}
