import { t, trMap } from "@/lib/i18n";
import { requireCtx } from "@/lib/auth";
import { listMembers, subscriptionPayments } from "@/server/users";
import { PLANS, TRIAL_DAYS, maxUsersFor, planById, subscriptionState } from "@/lib/plans";
import { dateText, tk, toBn, todayDhaka } from "@/lib/format";
import { PageBody, PageHeader } from "@/components/page";

const STATUS: Record<string, string> = trMap({ trial: "ফ্রি ট্রায়াল চলছে", active: "চালু আছে", grace: "মেয়াদ শেষ (কয়েকদিন সময় আছে)", expired: "মেয়াদ শেষ" });

export default async function SubscriptionPage() {
  const ctx = await requireCtx("subscription");
  const [pays, members] = await Promise.all([subscriptionPayments(ctx.shop.id), listMembers(ctx.shop.id)]);
  const sub = subscriptionState(ctx.shop);
  const plan = planById(ctx.shop.plan);
  const support = process.env.SUPPORT_PHONE;
  return (
    <>
      <PageHeader title={t("সাবস্ক্রিপশন")} />
      <PageBody className="max-w-4xl space-y-6">
        <div className={`card p-4 ${sub.status === "expired" || sub.status === "grace" ? "border-red-200 bg-red-50" : ""}`}>
          <div className="text-lg font-semibold">{STATUS[sub.status]}</div>
          <div className="text-sm text-slate-600">
            {t("প্যাকেজ:")} {plan?.label ?? t("ফ্রি ট্রায়াল")} {t("· ইউজার")} {toBn(members.filter((m) => m.active).length)}/{toBn(maxUsersFor(ctx.shop.plan))} {t("জন")}
            {sub.endsAt && <> {t("· মেয়াদ")} {dateText(todayDhaka(sub.endsAt))} {t("পর্যন্ত")}{sub.daysLeft > 0 && t(" (আর {0} দিন)", toBn(sub.daysLeft))}</>}
          </div>
          {sub.status === "expired" && <p className="mt-2 text-sm text-red-700">{t("আগের সব হিসাব দেখা যাবে, কিন্তু নতুন বিক্রি বা এন্ট্রি দিতে পেমেন্ট করতে হবে।")}</p>}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {PLANS.map((p) => (
            <div key={p.id} className={`card p-4 ${ctx.shop.plan === p.id ? "border-brand-500 ring-2 ring-brand-100" : ""}`}>
              <div className="font-semibold">{p.label}</div>
              <div className="text-2xl font-bold">{tk(p.monthly)}<span className="text-sm font-normal text-slate-500">{t("/মাস")}</span></div>
              <div className="text-sm text-slate-600">{t("সর্বোচ্চ")} {toBn(p.maxUsers)} {t("জন ইউজার, সব ফিচার")}</div>
            </div>
          ))}
        </div>
        <p className="text-sm text-slate-600">
          {t("নতুন দোকান প্রথম")} {toBn(TRIAL_DAYS)} {t("দিন ফ্রি। প্যাকেজ নিতে বা মেয়াদ বাড়াতে বিকাশ/নগদে পেমেন্ট করে NexaStock-কে জানান")}
          {support ? <>: <a href={`tel:${support}`} className="font-medium text-brand-700">{toBn(support)}</a></> : ""}{t("। পেমেন্ট পেলে মেয়াদ বাড়িয়ে দেওয়া হবে।")}
        </p>

        <div className="card overflow-x-auto">
          <div className="border-b border-slate-200 p-3 font-semibold">{t("পেমেন্টের ইতিহাস")}</div>
          {pays.length === 0 ? <p className="p-3 text-sm text-slate-500">{t("এখনো কোনো পেমেন্ট নেই।")}</p> : (
            <table className="table">
              <thead><tr><th>{t("তারিখ")}</th><th>{t("প্যাকেজ")}</th><th>{t("মাস")}</th><th className="text-right">{t("টাকা")}</th><th>{t("মেয়াদ")}</th></tr></thead>
              <tbody>
                {pays.map((p) => (
                  <tr key={p.id}>
                    <td>{dateText(todayDhaka(p.createdAt))}</td>
                    <td>{planById(p.plan)?.label ?? p.plan}</td>
                    <td>{toBn(p.months)}</td>
                    <td className="text-right">{tk(p.amount)}</td>
                    <td>{dateText(todayDhaka(p.paidUntil))} {t("পর্যন্ত")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </PageBody>
    </>
  );
}
