// সুপার অ্যাডমিন চালু করা বা পাসওয়ার্ড ভুলে গেলে আবার চালু করা:
//   npm run admin:arm -- someone@example.com
// এরপর ২৪ ঘণ্টার মধ্যে /admin/setup-এ সেই ইমেইল দিয়ে নিজে পাসওয়ার্ড দিতে হবে।
import { armAdmin } from "../src/server/admin";

const email = process.argv[2];
if (!email) {
  console.error("ইমেইল দিন: npm run admin:arm -- someone@example.com");
  process.exit(1);
}
armAdmin(email).then((a) => {
  console.log(`চালু হয়েছে, ${a.setupUntil?.toISOString()} পর্যন্ত /admin/setup-এ পাসওয়ার্ড দেওয়া যাবে`);
  process.exit(0);
});
