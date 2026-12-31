import { t } from "@/lib/i18n";
import Link from "next/link";
import { toBn } from "@/lib/format";

/** `sizes` দিলে "প্রতি পাতায়" বাছাই দেখায় (URL-এ `size`, বদলালে প্রথম পাতা) */
export function Pager({ page, total, size, params, sizes }: { page: number; total: number; size: number; params: Record<string, string | undefined>; sizes?: number[] }) {
  const pages = Math.max(1, Math.ceil(total / size));
  const showSizes = !!sizes?.length && total > Math.min(...sizes);
  if (pages <= 1 && !showSizes) return null;
  const href = (p: number, s = size) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
    if (sizes?.length) {
      if (s !== sizes[0]) q.set("size", String(s));
      else q.delete("size");
    }
    if (p > 1) q.set("page", String(p));
    else q.delete("page");
    const qs = q.toString();
    return qs ? `?${qs}` : "?";
  };
  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-sm">
      {pages > 1 && (
        <div className="flex items-center gap-3">
          {page > 1 && <Link className="btn-secondary" href={href(page - 1)}>{t("← আগের")}</Link>}
          <span className="text-slate-500">{t("পাতা")} {toBn(page)} / {toBn(pages)}</span>
          {page < pages && <Link className="btn-secondary" href={href(page + 1)}>{t("পরের →")}</Link>}
        </div>
      )}
      {showSizes && (
        <div className="flex items-center gap-1">
          <span className="mr-1 text-slate-500">{t("প্রতি পাতায়")}</span>
          {sizes!.map((s) => (
            <Link key={s} href={href(1, s)} scroll={false} aria-current={s === size ? "true" : undefined}
              className={`rounded-md border px-2 py-1 text-xs ${s === size ? "border-brand-500 bg-brand-50 font-semibold text-brand-700" : "border-slate-200 text-slate-600 hover:border-brand-400"}`}>
              {toBn(s)}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
