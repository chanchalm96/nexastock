import Link from "next/link";
import { ForgotForm } from "./form";

export default function ForgotPage() {
  const support = process.env.SUPPORT_PHONE;
  return (
    <div className="card p-6">
      <h1 className="mb-2 text-xl font-semibold">পাসওয়ার্ড ভুলে গেছেন?</h1>
      <p className="mb-4 text-sm text-slate-600">আগে "আমার অ্যাকাউন্ট" পাতা থেকে যে রিকভারি কোড লিখে রেখেছিলেন সেটা দিন।</p>
      <ForgotForm />
      <div className="mt-4 space-y-1 text-center text-sm text-slate-600">
        <p>কর্মচারী হলে দোকানের মালিককে বলুন, তিনি নতুন পাসওয়ার্ড দিতে পারবেন।</p>
        <p>মালিক আর কোড না থাকলে {support ? <>NexaStock সাপোর্টে ফোন করুন: {support}</> : "NexaStock সাপোর্টের সাথে যোগাযোগ করুন"}।</p>
        <p><Link href="/login" className="font-medium text-brand-700 underline">লগইনে ফিরে যান</Link></p>
      </div>
    </div>
  );
}
