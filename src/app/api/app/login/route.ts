import { NextResponse } from "next/server";
import { withLang } from "@/lib/i18n-server";
import { run } from "@/lib/auth";
import { appLogin } from "@/server/app-api";

// অ্যাপের লগইন: মোবাইল + পাসওয়ার্ড দিলে টোকেন ফেরত (কুকি নয়)
async function handlePOST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { phone?: string; password?: string };
  const r = await run(() => appLogin(String(body.phone ?? ""), String(body.password ?? "")));
  return NextResponse.json(r, { status: r.ok ? 200 : 400, headers: { "Cache-Control": "no-store" } });
}

export const POST = (req: Request) => withLang(() => handlePOST(req));
