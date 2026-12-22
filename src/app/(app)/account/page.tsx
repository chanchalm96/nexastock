import { requireCtx } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/permissions";
import { toBn } from "@/lib/format";
import { PageBody, PageHeader } from "@/components/page";
import { PasswordForm } from "./password-form";

export default async function AccountPage() {
  const ctx = await requireCtx();
  return (
    <>
      <PageHeader title="আমার অ্যাকাউন্ট" sub={`${ctx.user.name} · ${toBn(ctx.user.phone)} · ${ROLE_LABELS[ctx.role]}`} />
      <PageBody>
        <PasswordForm />
        <p className="mt-4 max-w-md text-sm text-slate-500">পাসওয়ার্ড ভুলে গেলে দোকানের মালিককে বলুন, তিনি নতুন পাসওয়ার্ড দিতে পারবেন।</p>
      </PageBody>
    </>
  );
}
