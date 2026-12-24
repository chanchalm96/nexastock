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
    max: process.env.NODE_ENV === "production" ? 5 : 10,
    prepare: false,
    idle_timeout: 20,
  });
if (process.env.NODE_ENV !== "production") globalThis.__nexaSql = client;

export const db = drizzle(client, { schema });
export type DB = typeof db;
export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
export { schema };
