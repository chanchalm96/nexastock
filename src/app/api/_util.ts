import { NextResponse } from "next/server";
import { run, type ActionResult } from "@/lib/auth";

export async function json<T>(fn: () => Promise<T>) {
  const r: ActionResult<T> = await run(fn);
  return NextResponse.json(r, { status: r.ok ? 200 : 400, headers: { "Cache-Control": "no-store" } });
}
