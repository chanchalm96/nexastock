// সার্ভার জাগিয়ে রাখার জন্য ছোট ঠিকানা। Hostinger ৫ মিনিট কোনো রিকোয়েস্ট না পেলে Node বন্ধ করে দেয়,
// তখন পরের জনের পাতা খুলতে ২-৩ সেকেন্ড বেশি লাগে। cron এটা কয়েক মিনিট পর পর ডাকে।
// ডাটাবেসে যায় না, তাই Neon ঘুমাতে পারে (ফ্রি সীমার ঘণ্টা খরচ হয় না)।
export const dynamic = "force-dynamic";

export function GET() {
  return new Response("ok", {
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}
