"use client";

import { CodeInput } from "@/components/scan-voice";
import { t } from "@/lib/i18n";
import { safe } from "@/lib/api-client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { moneyInput, parseMoney, parseQty } from "@/lib/format";
import { addCategoryAction, saveProduct, setProductImageAction } from "./actions";
import { DiscountInput, ImagePick, Toggle, discountText } from "@/components/product-bits";

type Field = { key: string; label: string; type: string; options: string[] | null };
type Cat = { id: string; name: string };
type Initial = {
  id: string;
  name: string;
  code: string | null;
  categoryId: string | null;
  unit: string;
  purchasePrice: number;
  salePrice: number;
  wholesalePrice: number | null;
  mrp: number | null;
  lowStock: number | null;
  attributes: Record<string, string>;
  isService: boolean;
  discount: number | null;
  discountPct: boolean;
  image: string | null;
};

export function ProductForm({ fields, categories, units, initial, showCost }: {
  fields: Field[];
  categories: Cat[];
  units: string[];
  initial?: Initial;
  showCost: boolean;
}) {
  const router = useRouter();
  const [cats, setCats] = useState(categories);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [isService, setIsService] = useState(initial?.isService ?? false);
  const [formKey, setFormKey] = useState(0);
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? "");
  const [disc, setDisc] = useState({ v: discountText(initial?.discount, initial?.discountPct), pct: initial?.discountPct ?? false });
  const [image, setImage] = useState<string | null>(initial?.image ?? null);
  const [active, setActive] = useState(true);

  async function newCategory() {
    const name = prompt(t("নতুন ক্যাটাগরির নাম"));
    if (!name) return;
    const r = await safe(addCategoryAction(name));
    if (!r.ok) return setError(r.error);
    setCats((c) => [...c, r.data].sort((a, b) => a.name.localeCompare(b.name)));
    setCategoryId(r.data.id);
  }

  function submit(form: HTMLFormElement, andNew: boolean) {
    const fd = new FormData(form);
    const attributes: Record<string, string> = {};
    for (const f of fields) attributes[f.key] = String(fd.get(`attr_${f.key}`) ?? "");
    const low = String(fd.get("lowStock") ?? "").trim();
    setError(null);
    setSaved(null);
    start(async () => {
      const r = await saveProduct(initial?.id ?? null, {
        name: String(fd.get("name") ?? ""),
        code: String(fd.get("code") ?? ""),
        categoryId: categoryId || null,
        unit: String(fd.get("unit") ?? ""),
        purchasePrice: showCost ? parseMoney(String(fd.get("purchasePrice") ?? "")) : initial?.purchasePrice,
        salePrice: parseMoney(String(fd.get("salePrice") ?? "")),
        wholesalePrice: String(fd.get("wholesalePrice") ?? "").trim() ? parseMoney(String(fd.get("wholesalePrice"))) : null,
        mrp: String(fd.get("mrp") ?? "").trim() ? parseMoney(String(fd.get("mrp"))) : null,
        lowStock: low ? parseQty(low) : null,
        openingStock: parseQty(String(fd.get("openingStock") ?? "")),
        attributes,
        isService,
        discount: disc.v.trim() ? (disc.pct ? Math.round(parseQty(disc.v) * 100) : parseMoney(disc.v)) : null,
        discountPct: disc.pct,
        ...(initial ? {} : { active }),
      });
      if (!r.ok) return setError(r.error);
      if (image !== (initial?.image ?? null)) {
        const ri = await safe(setProductImageAction(r.data.id, image));
        if (!ri.ok) return setError(ri.error);
      }
      if (andNew) {
        setSaved(t("\"{0}\" সেভ হয়েছে", fd.get("name")));
        setFormKey((k) => k + 1);
        setDisc({ v: "", pct: false });
        setImage(null);
        window.scrollTo({ top: 0 });
      } else {
        router.push(`/products/${r.data.id}`);
        router.refresh();
      }
    });
  }

  return (
    <form
      key={formKey}
      className="card max-w-2xl space-y-4 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit(e.currentTarget, false);
      }}
    >
      {saved && <p className="rounded-lg bg-brand-50 p-2 text-sm text-brand-700">{saved}{t("। এবার পরেরটা লিখুন।")}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label">{t("প্রোডাক্টের নাম *")}</label>
          <input name="name" className="input" defaultValue={initial?.name} required autoFocus />
        </div>
        <div>
          <label className="label">{t("কোড")}</label>
          <CodeInput defaultValue={initial?.code ?? ""} placeholder={t("না দিলেও চলবে, বারকোডও দেওয়া যায়")} />
        </div>
        <div>
          <label className="label">{t("ক্যাটাগরি")}</label>
          <div className="flex gap-2">
            <select className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">{t("— নেই —")}</option>
              {cats.map((c) => <option key={c.id} value={c.id}>{t(c.name)}</option>)}
            </select>
            <button type="button" className="btn-secondary px-3" onClick={newCategory} title={t("নতুন ক্যাটাগরি")}>+</button>
          </div>
        </div>

        {fields.map((f) => (
          <div key={f.key}>
            <label className="label">{t(f.label)}</label>
            {f.type === "select" && f.options?.length ? (
              <select name={`attr_${f.key}`} className="input" defaultValue={initial?.attributes[f.key] ?? ""}>
                <option value="">—</option>
                {f.options.map((o) => <option key={o}>{o}</option>)}
              </select>
            ) : (
              <input
                name={`attr_${f.key}`}
                type={f.type === "date" ? "date" : "text"}
                inputMode={f.type === "number" ? "decimal" : undefined}
                className="input"
                defaultValue={initial?.attributes[f.key] ?? ""}
              />
            )}
          </div>
        ))}

        {showCost && (
          <div>
            <label className="label">{t("কেনা দাম (৳)")}</label>
            <input name="purchasePrice" className="input" inputMode="decimal" defaultValue={moneyInput(initial?.purchasePrice ?? 0)} />
          </div>
        )}
        <div>
          <label className="label">{t("বিক্রি দাম (৳)")}</label>
          <input name="salePrice" className="input" inputMode="decimal" defaultValue={moneyInput(initial?.salePrice ?? 0)} />
        </div>
        <div>
          <label className="label">{t("পাইকারি দাম (৳)")}</label>
          <input name="wholesalePrice" className="input" inputMode="decimal" defaultValue={initial?.wholesalePrice ? moneyInput(initial.wholesalePrice) : ""} placeholder={t("ঐচ্ছিক")} />
        </div>
        <div>
          <label className="label">{t("ছাড় (প্রতি পিসে)")}</label>
          <DiscountInput value={disc.v} pct={disc.pct} onChange={(v, pct) => setDisc({ v, pct })} />
        </div>
        <div>
          <label className="label">{t("MRP (গায়ের দাম, ৳)")}</label>
          <input name="mrp" className="input" inputMode="decimal" defaultValue={initial?.mrp ? moneyInput(initial.mrp) : ""} placeholder={t("ঐচ্ছিক")} />
        </div>
        <div>
          <label className="label">{t("ইউনিট")}</label>
          <input name="unit" className="input" list="units" defaultValue={initial?.unit ?? t("পিস")} />
          <datalist id="units">{units.map((u) => <option key={u} value={u} />)}</datalist>
        </div>
        {!isService && (
          <>
            {!initial && (
              <div>
                <label className="label">{t("এখন স্টকে কতগুলো আছে")}</label>
                <input name="openingStock" className="input" inputMode="decimal" placeholder={t("০")} />
              </div>
            )}
            <div>
              <label className="label">{t("স্টক কত কমলে সতর্ক করবে")}</label>
              <input name="lowStock" className="input" inputMode="decimal" defaultValue={initial?.lowStock ?? ""} placeholder={t("না দিলে সেটিংসের সীমা")} />
            </div>
          </>
        )}
      </div>
      <div>
        <label className="label">{t("ছবি")}</label>
        <ImagePick value={image} onChange={setImage} onError={setError} />
      </div>
      {!initial && <Toggle on={active} onChange={setActive} label={t("চালু (বিক্রির তালিকায় দেখাবে)")} />}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={isService} onChange={(e) => setIsService(e.target.checked)} />
        {t("এটা সার্ভিস (যেমন মেরামত, ফিটিং চার্জ), স্টক রাখার দরকার নেই")}
      </label>

      {error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={pending}>{pending ? t("সেভ হচ্ছে...") : t("সেভ")}</button>
        {!initial && (
          <button
            type="button"
            className="btn-secondary"
            disabled={pending}
            onClick={(e) => {
              const form = e.currentTarget.form;
              if (form?.reportValidity()) submit(form, true);
            }}
          >
            {t("সেভ করে আরেকটা")}
          </button>
        )}
      </div>
    </form>
  );
}
