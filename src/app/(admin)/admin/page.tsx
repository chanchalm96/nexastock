import Link from "next/link";
import { redirect } from "next/navigation";
import { adminAccess } from "@/lib/admin-auth";
import { adminLogoutAction } from "./actions";
import { allShops } from "@/server/users";
import { businessType } from "@/lib/business-types";
import { planById, subscriptionState } from "@/lib/plans";
import { dateText, toBn, todayDhaka } from "@/lib/format";
import { PageBody, PageHeader } from "@/components/page";
import { RecordForm } from "./record-form";

// শুধু সুপার অ্যাডমিন (আলাদা অ্যাডমিন লগইন, বা SUPER_ADMIN_PHONES): সব দোকান আর সাবস্ক্রিপশন পেমেন্ট
export default async function AdminPage() {
  const who = await adminAccess();
  if (!who) redirect("/admin/login");
  const shops = await allShops();
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-white px-4 py-3">
        <div className="font-bold text-brand-700">NexaStock অ্যাডমিন</div>
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <span>{who.label}</span>
          {who.adminId ? (
            <form action={adminLogoutAction}><button className="text-brand-700 underline">লগআউট</button></form>
          ) : (
            <Link href="/" className="text-brand-700 underline">দোকানে ফিরুন</Link>
          )}
        </div>
      </div>
      <PageHeader title="সব দোকান" sub={`মোট ${toBn(shops.length)}টা দোকান`} />
      <PageBody>
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>দোকান</th><th>মালিক</th><th>ধরন</th><th>ইউজার / বিক্রি</th><th>অবস্থা</th><th></th></tr></thead>
            <tbody>
              {shops.map(({ shop, owner, users, sales }) => {
                const s = subscriptionState(shop);
                return (
                  <tr key={shop.id}>
                    <td>{shop.name}<div className="text-xs text-slate-500">খোলা {dateText(todayDhaka(shop.createdAt))}</div></td>
                    <td className="text-sm">{owner}</td>
                    <td className="text-sm">{businessType(shop.businessType).label}</td>
                    <td className="text-sm">{toBn(users)} / {toBn(sales)}</td>
                    <td className="text-sm">
                      <span className={`badge ${s.status === "active" ? "bg-brand-50 text-brand-700" : s.status === "trial" ? "bg-blue-50 text-blue-700" : "bg-red-50 text-red-700"}`}>{planById(shop.plan)?.label ?? "ট্রায়াল"}</span>
                      {s.endsAt && <div className="text-xs text-slate-500">{dateText(todayDhaka(s.endsAt))} পর্যন্ত</div>}
                    </td>
                    <td><RecordForm shopId={shop.id} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </PageBody>
    </>
  );
}
