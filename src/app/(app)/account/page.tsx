import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/permissions";
import { toBn } from "@/lib/format";
import { hasRecoveryCode } from "@/server/recovery";
import { PageBody, PageHeader } from "@/components/page";
import { PasswordForm } from "./password-form";
import { RecoveryForm } from "./recovery-form";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ recovered?: string }> }) {
  const ctx = await requireCtx();
  const sp = await searchParams;
  const hasCode = await hasRecoveryCode(ctx.user.id);
  return (
    <>
      <PageHeader title={t("আমার অ্যাকাউন্ট")} sub={`${ctx.user.name} · ${toBn(ctx.user.phone)} · ${ROLE_LABELS[ctx.role]}`} />
      <PageBody className="space-y-4">
        {sp.recovered && (
          <p className="max-w-md rounded-lg bg-brand-50 p-3 text-sm text-brand-700">{t("নতুন পাসওয়ার্ড বসেছে। পুরোনো রিকভারি কোড আর কাজ করবে না, নিচে থেকে নতুন একটা বানিয়ে রাখুন।")}</p>
        )}
        <PasswordForm />
        <RecoveryForm hasCode={hasCode} />
        <p className="max-w-md text-sm text-slate-500">{t("কর্মচারীরা পাসওয়ার্ড ভুলে গেলে দোকানের মালিক \"ইউজার\" পাতা থেকে নতুন পাসওয়ার্ড দিতে পারেন।")}</p>
      </PageBody>
    </>
  );
}
