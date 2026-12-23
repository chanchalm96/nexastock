import { redirect } from "next/navigation";
import { adminAccess } from "@/lib/admin-auth";
import { AdminNav } from "./nav";

export const metadata = { title: "সুপার অ্যাডমিন · NexaStock", robots: { index: false } };

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const who = await adminAccess();
  if (!who) redirect("/admin/login");
  return (
    <div className="flex min-h-dvh bg-slate-50">
      <AdminNav label={who.label} viaShop={!who.adminId} />
      <main className="min-w-0 flex-1 pt-[92px] pb-8 lg:pt-0">{children}</main>
    </div>
  );
}
