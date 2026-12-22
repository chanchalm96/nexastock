// সার্ভারে JSON পাঠানো, সময়সীমাসহ। ঝুলে থাকলে ব্যবহারকারীকে জানানো যায়।
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string; network?: boolean };

export async function postJson<T>(url: string, body: unknown, timeoutMs = 20000): Promise<ApiResult<T>> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (res.status === 401) return { ok: false, error: "আবার লগইন করুন" };
    const data = await res.json().catch(() => null);
    if (!data) return { ok: false, error: "সার্ভার থেকে ঠিকমতো উত্তর আসেনি", network: true };
    return data as ApiResult<T>;
  } catch {
    return {
      ok: false,
      network: true,
      error: ctrl.signal.aborted ? "সার্ভার সাড়া দিতে দেরি করছে" : "নেট সংযোগ পাওয়া যাচ্ছে না",
    };
  } finally {
    clearTimeout(timer);
  }
}

export function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  // পুরোনো ব্রাউজারের জন্য
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16),
  );
}
