// ভুল পাসওয়ার্ড বারবার দিলে কিছুক্ষণ আটকে রাখা (একটা নম্বরে ১৫ মিনিটে ১০ বার)।
// সার্ভারের মেমোরিতে থাকে; সার্ভার নতুন করে চালু হলে মুছে যায়, তাতে সমস্যা নেই।
const WINDOW = 15 * 60 * 1000;
const MAX = 10;
const fails = new Map<string, { count: number; first: number }>();

export function loginBlocked(phone: string) {
  const f = fails.get(phone);
  if (!f) return false;
  if (Date.now() - f.first > WINDOW) {
    fails.delete(phone);
    return false;
  }
  return f.count >= MAX;
}

export function noteLoginFail(phone: string) {
  const f = fails.get(phone);
  if (!f || Date.now() - f.first > WINDOW) fails.set(phone, { count: 1, first: Date.now() });
  else f.count++;
  if (fails.size > 10000) fails.clear();
}

export function clearLoginFails(phone: string) {
  fails.delete(phone);
}
