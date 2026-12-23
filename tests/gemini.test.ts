import { test } from "node:test";
import assert from "node:assert/strict";
import { readNotebookPhoto } from "@/server/photo-sales";

const realFetch = globalThis.fetch;
function mock(responses: { status: number; body: unknown }[]) {
  const calls: string[] = [];
  globalThis.fetch = (async (url: string) => {
    calls.push(String(url).match(/models\/([^:]+)/)?.[1] ?? "");
    const r = responses.shift() ?? { status: 503, body: {} };
    return new Response(typeof r.body === "string" ? r.body : JSON.stringify(r.body), { status: r.status });
  }) as typeof fetch;
  return calls;
}
const ok = { candidates: [{ content: { parts: [{ text: JSON.stringify({ date: "", lines: [{ text: "FZ মবিল ফি:", en: "FZ mobil filter", qty: 1, amount: 700 }] }) }] } }] };

test("একটা মডেল ব্যস্ত হলে পরেরটা দিয়ে পড়ে", async () => {
  process.env.GEMINI_API_KEY = "test";
  const calls = mock([{ status: 503, body: { error: { message: "high demand" } } }, { status: 200, body: ok }]);
  const r = await readNotebookPhoto("aGVsbG8=", "image/jpeg");
  assert.equal(r.lines[0].amount, 70000);
  assert.deepEqual(calls, ["gemini-3.5-flash", "gemini-3.5-flash-lite"]);
  globalThis.fetch = realFetch;
});

test("সব ব্যস্ত বা key ভুল হলে আসল কারণ বলে", async () => {
  process.env.GEMINI_API_KEY = "test";
  mock([{ status: 503, body: {} }, { status: 404, body: {} }, { status: 503, body: {} }]);
  await assert.rejects(readNotebookPhoto("aGVsbG8=", "image/jpeg"), /ব্যস্ত/);
  const calls = mock([{ status: 400, body: { error: { message: "API key not valid. Please pass a valid API key.", status: "INVALID_ARGUMENT" } } }]);
  await assert.rejects(readNotebookPhoto("aGVsbG8=", "image/jpeg"), /key/);
  assert.equal(calls.length, 1);
  mock([{ status: 429, body: {} }, { status: 429, body: {} }, { status: 429, body: {} }]);
  await assert.rejects(readNotebookPhoto("aGVsbG8=", "image/jpeg"), /সীমা/);
  globalThis.fetch = realFetch;
  delete process.env.GEMINI_API_KEY;
});
