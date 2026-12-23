import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { ADMIN_SESSION_DAYS, adminFromToken, endAdminSession, newAdminSession } from "@/server/admin";
import { getCtx } from "./auth";
import { initLang } from "./i18n-server";

const COOKIE = "nx_admin";

export async function startAdminSession(adminId: string) {
  const token = await newAdminSession(adminId);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_DAYS * 86400,
  });
}

export async function stopAdminSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await endAdminSession(token);
  jar.delete(COOKIE);
}

export const getAdmin = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? adminFromToken(token) : null;
});

// অ্যাডমিন পাতা খোলা যায় দুইভাবে: আলাদা অ্যাডমিন লগইন, অথবা SUPER_ADMIN_PHONES-এর নম্বরে দোকানের লগইন
export async function adminAccess(): Promise<{ adminId: string | null; userId: string | null; label: string } | null> {
  await initLang();
  const a = await getAdmin();
  if (a) return { adminId: a.id, userId: null, label: a.email };
  const c = await getCtx();
  if (c?.isSuperAdmin) return { adminId: null, userId: c.user.id, label: c.user.phone };
  return null;
}
