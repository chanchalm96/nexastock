import { t } from "@/lib/i18n";
import Link from "next/link";
import { toBn } from "@/lib/format";

export function Pager({ page, total, size, params }: { page: number; total: number; size: number; params: Record<string, string | undefined> }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1) return null;
  const href = (p: number) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
    q.set("page", String(p));
    return `?${q.toString()}`;
  };
  return (
    <div className="mt-4 flex items-center justify-center gap-3 text-sm">
      {page > 1 && <Link className="btn-secondary" href={href(page - 1)}>{t("← আগের")}</Link>}
      <span className="text-slate-500">{t("পাতা")} {toBn(page)} / {toBn(pages)}</span>
      {page < pages && <Link className="btn-secondary" href={href(page + 1)}>{t("পরের →")}</Link>}
    </div>
  );
}
