import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

declare global {
  // dev-এ hot reload-এ বারবার কানেকশন না খোলার জন্য
  var __nexaSql: ReturnType<typeof postgres> | undefined;
}

// URL না থাকলে বিল্ডের সময় ভাঙবে না; প্রথম কোয়েরিতে ভুল দেখাবে
const url = process.env.DATABASE_URL ?? "postgres://missing-database-url@localhost:1/none";

// Neon-এর pooled URL-এ prepared statement বন্ধ রাখতে হয়
const client =
  globalThis.__nexaSql ??
  postgres(url, {
    max: 10,
    prepare: false,
    // খোলা সংযোগ ৪ মিনিট রাখা: আগে ২০ সেকেন্ড পরেই বন্ধ হতো, তাই একটু থেমে পরের পাতা খুললেই
    // Neon-এ আবার নতুন সংযোগ (TLS + লগইন) বানাতে হতো। Neon ৫ মিনিট কাজ না পেলে ঘুমায়, তার আগেই বন্ধ হয়।
    idle_timeout: 240,
    connect_timeout: 15,
  });
if (process.env.NODE_ENV !== "production") globalThis.__nexaSql = client;

export const db = drizzle(client, { schema });
export type DB = typeof db;
export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
export { schema };
