// ব্যবহারকারীকে দেখানোর মতো ভুল (বাংলায়)
export class ActionError extends Error {}

// একই client_key দিয়ে দুটো অনুরোধ একসাথে এলে (যেমন নেট ধীর বলে আবার চাপা) দ্বিতীয়টা unique index-এ আটকায়।
// তখন আরেকবার চালালে আগের সেভ হওয়া এন্ট্রিই পাওয়া যায়, ব্যবহারকারী ভুল বার্তা দেখে না।
export function isClientKeyClash(e: unknown): boolean {
  let x = e as { code?: string; constraint_name?: string; cause?: unknown } | undefined;
  for (let i = 0; i < 4 && x; i++) {
    if (x.code === "23505" && String(x.constraint_name ?? "").endsWith("client_key")) return true;
    x = x.cause as typeof x;
  }
  return false;
}

export async function onceMoreIfClash<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (isClientKeyClash(e)) return fn();
    throw e;
  }
}
