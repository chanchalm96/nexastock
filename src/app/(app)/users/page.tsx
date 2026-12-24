import { t } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { listMembers } from "@/server/users";
import { maxUsersFor } from "@/lib/plans";
import { PageBody, PageHeader } from "@/components/page";
import { Members } from "./members";

export default async function UsersPage() {
  const ctx = await requireCtx("users");
  const members = await listMembers(ctx.shop.id);
  return (
    <>
      <PageHeader title={t("ইউজার")} sub={t("প্রত্যেক কর্মচারী নিজের মোবাইল নম্বর আর পাসওয়ার্ডে লগইন করবে")} />
      <PageBody className="max-w-4xl">
        <Members members={members.map((m) => ({ userId: m.userId, name: m.name, phone: m.phone, role: m.role, active: m.active }))} me={ctx.user.id} limit={maxUsersFor(ctx.shop.plan)} />
      </PageBody>
    </>
  );
}
