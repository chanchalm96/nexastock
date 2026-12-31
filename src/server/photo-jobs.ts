import { randomUUID } from "node:crypto";
import { t as tr } from "@/lib/i18n";
import { ActionError } from "./errors";

// খাতার ছবি পড়া সময় নেয় (AI মাঝে মাঝে এক মিনিটের বেশি), কিন্তু Hostinger প্রায় ১ মিনিটে অনুরোধ কাটে।
// তাই পড়া পেছনে চলে: অনুরোধ সাথে সাথে কাজের নম্বর ফেরত দেয়, ব্রাউজার কয়েক সেকেন্ড পর পর খোঁজ নেয়।
// কাজগুলো এই সার্ভারের মেমোরিতে থাকে (১৫ মিনিট); সার্ভার নতুন করে চালু হলে হারায়, তখন আবার ছবি দিতে হয়।
type Job<T> = { shopId: string; userId: string; started: number; result?: T; error?: string };
const KEEP_MS = 15 * 60_000;
const g = globalThis as unknown as { __nxPhotoJobs?: Map<string, Job<unknown>> };
const jobs = (g.__nxPhotoJobs ??= new Map());

function sweep() {
  const now = Date.now();
  for (const [id, j] of jobs) if (now - j.started > KEEP_MS) jobs.delete(id);
}

export function startJob<T>(shopId: string, userId: string, work: () => Promise<T>): string {
  sweep();
  // একজন ইউজারের একসাথে অনেক কাজ নয়
  const mine = [...jobs.values()].filter((j) => j.userId === userId && j.result === undefined && j.error === undefined).length;
  if (mine >= 3) throw new ActionError(tr("আগের ছবি এখনো পড়া হচ্ছে, একটু পরে দিন"));
  const id = randomUUID();
  const job: Job<T> = { shopId, userId, started: Date.now() };
  jobs.set(id, job as Job<unknown>);
  work()
    .then((r) => {
      job.result = r;
    })
    .catch((e) => {
      job.error = e instanceof ActionError ? e.message : tr("ছবিটা পড়া যায়নি, আরেকবার চেষ্টা করুন");
      if (!(e instanceof ActionError)) console.error("photo job", e);
    });
  return id;
}

export type JobState<T> = { status: "working"; seconds: number } | { status: "done"; result: T } | { status: "error"; error: string } | { status: "missing" };

// শুধু যে দোকান আর ইউজার কাজটা দিয়েছে, তারাই দেখতে পায়
export function jobState<T>(id: string, shopId: string, userId: string): JobState<T> {
  const j = jobs.get(id) as Job<T> | undefined;
  if (!j || j.shopId !== shopId || j.userId !== userId) return { status: "missing" };
  if (j.error !== undefined) {
    jobs.delete(id);
    return { status: "error", error: j.error };
  }
  if (j.result !== undefined) {
    jobs.delete(id);
    return { status: "done", result: j.result };
  }
  return { status: "working", seconds: Math.round((Date.now() - j.started) / 1000) };
}
