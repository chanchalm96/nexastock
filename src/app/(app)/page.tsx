import Link from "next/link";
import { requireCtx } from "@/lib/auth";
import { PageBody, PageHeader } from "@/components/page";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const ctx = await requireCtx();
  const sp = await searchParams;
  return (
    <>
      <PageHeader title="ড্যাশবোর্ড" sub={ctx.shop.name} actions={<Link href="/sales/new" className="btn-primary">+ নতুন বিক্রি</Link>} />
      <PageBody>
        {sp.welcome && (
          <div className="card mb-4 border-brand-100 bg-brand-50 p-4">
            <div className="font-semibold text-brand-700">স্বাগতম, {ctx.user.name}!</div>
            <div className="text-sm text-slate-600">শুরু করতে প্রথমে প্রোডাক্ট যোগ করুন, অথবা Excel ফাইল থেকে একসাথে ইমপোর্ট করুন।</div>
          </div>
        )}
        <p className="text-slate-500">ড্যাশবোর্ড পরের ধাপে আসছে।</p>
      </PageBody>
    </>
  );
}
