"use client";
import { FileDrop } from "@/components/file-drop";
import { parseQty } from "@/lib/format";

import { t, trMap } from "@/lib/i18n";
import { safe } from "@/lib/api-client";
import { useState, useTransition } from "react";
import type { LogoCrop, ShopSettings } from "@/db/schema";
import { ASPECTS, ImageCropper, cropStyle, cropToDataUrl } from "@/components/image-cropper";
import { addCategoryAction, addFieldAction, deleteCategoryAction, saveLogoAction, saveLogoCropAction, saveShopAction, updateFieldAction, saveQrAction } from "./actions";

function useAction() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  function go(fn: () => Promise<{ ok: true } | { ok: false; error: string }>, okText = t("সেভ হয়েছে")) {
    setMsg(null);
    start(async () => {
      const r = await fn();
      setMsg(r.ok ? { ok: true, text: okText } : { ok: false, text: r.error });
    });
  }
  const note = msg && <p className={`text-sm ${msg.ok ? "text-brand-700" : "text-red-600"}`}>{msg.text}</p>;
  return { pending, go, note };
}

export function ShopForm({ shop, modelGroups, isOwner }: { shop: { name: string; phone: string | null; address: string | null; settings: ShopSettings }; modelGroups: string[]; isOwner: boolean }) {
  const { pending, go, note } = useAction();
  return (
    <form
      className="card space-y-4 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        go(() =>
          saveShopAction({
            name: String(fd.get("name")),
            phone: String(fd.get("phone") ?? ""),
            address: String(fd.get("address") ?? ""),
            settings: {
              printSize: fd.get("printSize") as ShopSettings["printSize"],
              invoiceFooter: String(fd.get("invoiceFooter") ?? ""),
              invoiceTerms: String(fd.get("invoiceTerms") ?? "").slice(0, 600),
              showSignature: fd.get("showSignature") === "on",
              ...(isOwner ? { allowBelowCost: fd.get("allowBelowCost") === "on", staffSeeCost: fd.get("staffSeeCost") === "on", blockNoStock: fd.get("blockNoStock") === "on" } : {}),
              defaultLowStock: String(fd.get("defaultLowStock") ?? "").trim() ? parseQty(String(fd.get("defaultLowStock"))) : null,
              modelGroups: String(fd.get("modelGroups") ?? "").split("\n").map((l) => l.trim()).filter(Boolean),
            },
          }),
        );
      }}
    >
      <div className="font-semibold">{t("দোকানের তথ্য ও প্রিন্ট")}</div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">{t("দোকানের নাম")}</label>
          <input name="name" className="input" defaultValue={shop.name} required />
        </div>
        <div>
          <label className="label">{t("ফোন (রসিদে দেখাবে)")}</label>
          <input name="phone" className="input" defaultValue={shop.phone ?? ""} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">{t("ঠিকানা (রসিদে দেখাবে)")}</label>
          <input name="address" className="input" defaultValue={shop.address ?? ""} />
        </div>
        <div>
          <label className="label">{t("রসিদ প্রিন্টের মাপ")}</label>
          <select name="printSize" className="input" defaultValue={shop.settings.printSize ?? "80mm"}>
            <option value="80mm">{t("থার্মাল ৮০ মিমি")}</option>
            <option value="58mm">{t("থার্মাল ৫৮ মিমি")}</option>
            <option value="a5">{t("ছোট কাগজ (A5)")}</option>
            <option value="a4">{t("সাধারণ প্রিন্টার (A4)")}</option>
          </select>
        </div>
        <div>
          <label className="label">{t("রসিদের নিচের লেখা")}</label>
          <input name="invoiceFooter" className="input" defaultValue={shop.settings.invoiceFooter ?? ""} placeholder={t("যেমন: বিক্রিত মাল ফেরত নেওয়া হয় না")} />
        </div>
        <div>
          <label className="label">{t("কম স্টকের সীমা (সব প্রোডাক্টের জন্য)")}</label>
          <input name="defaultLowStock" className="input" inputMode="decimal" defaultValue={shop.settings.defaultLowStock ?? ""} placeholder={t("যেমন: ৫")} />
          <p className="mt-1 text-xs text-slate-500">{t("স্টক এর সমান বা কম হলে \"কম স্টক\" দেখাবে। কোনো প্রোডাক্টে আলাদা সীমা দিলে সেটাই চলবে।")}</p>
        </div>
        <div className="sm:col-span-2">
          <label className="label">{t("রসিদে শর্ত (ঐচ্ছিক, প্রতি লাইনে একটা)")}</label>
          <textarea name="invoiceTerms" className="input min-h-20" maxLength={600} defaultValue={shop.settings.invoiceTerms ?? ""} placeholder={t("যেমন: ওয়ারেন্টি ৬ মাস\nভাঙা মাল ফেরত হবে না")} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">{t("একসাথে চলে এমন মডেল (প্রতি লাইনে একটা দল, কমা দিয়ে)")}</label>
          <textarea name="modelGroups" className="input min-h-24 font-mono text-sm" maxLength={2000} defaultValue={modelGroups.join("\n")} placeholder={t("যেমন: MT15, R15, R15M")} />
          <p className="mt-1 text-xs text-slate-500">{t("এক লাইনের মডেলগুলোর মাল একই ধরা হয়। খাতার ছবি আর বাংলা সার্চে \"MT\" লিখলে R15-এর মালও দেখাবে।")}</p>
        </div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="showSignature" defaultChecked={!!shop.settings.showSignature} className="h-4 w-4" />
          {t("রসিদের নিচে স্বাক্ষরের জায়গা রাখুন (কাস্টমার ও দোকান)")}
        </label>
        <label className={`flex items-start gap-2 text-sm sm:col-span-2 ${isOwner ? "" : "opacity-60"}`}>
          <input type="checkbox" name="allowBelowCost" defaultChecked={!!shop.settings.allowBelowCost} disabled={!isOwner} className="mt-0.5 h-4 w-4" />
          <span>
            {t("কেনা দামের চেয়ে কমে বিক্রি করতে দিন")}
            <span className="block text-xs text-slate-500">{t("বন্ধ থাকলে কোনো লাইনের দাম কেনা দামের চেয়ে কম হলে বিক্রি সেভ হবে না। কম দিতে হলে ছাড় হিসেবে দেওয়া যায়, সেটা লাভ থেকে কাটে। শুধু মালিক বদলাতে পারেন।")}</span>
          </span>
        </label>
        <label className={`flex items-start gap-2 text-sm sm:col-span-2 ${isOwner ? "" : "opacity-60"}`}>
          <input type="checkbox" name="blockNoStock" defaultChecked={!!shop.settings.blockNoStock} disabled={!isOwner} className="mt-0.5 h-4 w-4" />
          <span>
            {t("স্টকে না থাকলে বিক্রি আটকাবে")}
            <span className="block text-xs text-slate-500">{t("বন্ধ থাকলে স্টকের চেয়ে বেশি বিক্রিতে শুধু লাল সতর্কতা আসে, বিক্রি সেভ হয় আর স্টক মাইনাসে যায়। চালু করলে বিক্রি সেভ হবে না। শুধু মালিক বদলাতে পারেন।")}</span>
          </span>
        </label>
        <label className={`flex items-start gap-2 text-sm sm:col-span-2 ${isOwner ? "" : "opacity-60"}`}>
          <input type="checkbox" name="staffSeeCost" defaultChecked={shop.settings.staffSeeCost !== false} disabled={!isOwner} className="mt-0.5 h-4 w-4" />
          <span>
            {t("কর্মচারী কেনা দাম দেখতে পারবে")}
            <span className="block text-xs text-slate-500">{t("বন্ধ করলে কর্মচারী প্রোডাক্টের তালিকা, প্রোডাক্টের পাতা আর বিক্রির সার্চে কেনা দাম দেখবে না। লাভের হিসাব কর্মচারী এমনিতেই দেখে না। শুধু মালিক বদলাতে পারেন।")}</span>
          </span>
        </label>
      </div>
      {note}
      <button className="btn-primary" disabled={pending}>{pending ? t("সেভ হচ্ছে...") : t("সেভ")}</button>
    </form>
  );
}

type Field = { id: string; label: string; type: string; searchable: boolean; showInList: boolean; active: boolean };
const TYPE_LABEL: Record<string, string> = trMap({ text: "লেখা", number: "সংখ্যা", date: "তারিখ", select: "তালিকা থেকে বাছাই" });

export function FieldsForm({ fields }: { fields: Field[] }) {
  const { pending, go, note } = useAction();
  const [type, setType] = useState("text");
  return (
    <div className="card p-4">
      <div className="font-semibold">{t("প্রোডাক্টের বাড়তি ঘর")}</div>
      <p className="mb-3 text-sm text-slate-500">{t("আপনার দোকানে প্রোডাক্টের যে তথ্য লাগে (যেমন পার্টস নম্বর, সাইজ, রং, মেয়াদ)। \"সার্চে\" চালু থাকলে এই ঘরের লেখা দিয়েও প্রোডাক্ট খোঁজা যাবে।")}</p>
      <div className="space-y-2">
        {fields.map((f) => (
          <div key={f.id} className={`flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 p-2 ${f.active ? "" : "opacity-50"}`}>
            <input
              className="input w-44 py-1"
              defaultValue={f.label}
              onBlur={(e) => e.target.value.trim() && e.target.value !== f.label && go(() => updateFieldAction(f.id, { label: e.target.value }))}
            />
            <span className="text-xs text-slate-500">{TYPE_LABEL[f.type] ?? f.type}</span>
            <label className="flex items-center gap-1 text-sm">
              <input type="checkbox" defaultChecked={f.searchable} onChange={(e) => go(() => updateFieldAction(f.id, { searchable: e.target.checked }))} /> {t("সার্চে")}
            </label>
            <label className="flex items-center gap-1 text-sm">
              <input type="checkbox" defaultChecked={f.showInList} onChange={(e) => go(() => updateFieldAction(f.id, { showInList: e.target.checked }))} /> {t("তালিকায় দেখাবে")}
            </label>
            <button className="ml-auto text-sm text-slate-600 underline" onClick={() => go(() => updateFieldAction(f.id, { active: !f.active }))}>
              {f.active ? t("বন্ধ করুন") : t("চালু করুন")}
            </button>
          </div>
        ))}
        {fields.length === 0 && <p className="text-sm text-slate-500">{t("কোনো বাড়তি ঘর নেই।")}</p>}
      </div>
      <form
        className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-200 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const form = e.currentTarget;
          const options = String(fd.get("options") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
          go(async () => {
            const r = await safe(addFieldAction({ label: String(fd.get("label")), type: type as "text", searchable: fd.get("searchable") === "on", options }));
            if (r.ok) form.reset();
            return r;
          }, t("ঘর যোগ হয়েছে"));
        }}
      >
        <div>
          <label className="label">{t("নতুন ঘরের নাম")}</label>
          <input name="label" className="input" required placeholder={t("যেমন: মডেল")} />
        </div>
        <div>
          <label className="label">{t("ধরন")}</label>
          <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
            {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {type === "select" && (
          <div>
            <label className="label">{t("বাছাইয়ের অপশন (কমা দিয়ে)")}</label>
            <input name="options" className="input" placeholder={t("আসল, কপি")} />
          </div>
        )}
        <label className="flex items-center gap-1 pb-2 text-sm"><input type="checkbox" name="searchable" defaultChecked /> {t("সার্চে")}</label>
        <button className="btn-secondary" disabled={pending}>{t("যোগ করুন")}</button>
      </form>
      <div className="mt-2">{note}</div>
    </div>
  );
}

export function CategoriesForm({ categories }: { categories: { id: string; name: string }[] }) {
  const { pending, go, note } = useAction();
  return (
    <div className="card p-4">
      <div className="mb-3 font-semibold">{t("প্রোডাক্টের ক্যাটাগরি")}</div>
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <span key={c.id} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-sm">
            {t(c.name)}
            <button
              className="text-slate-400 hover:text-red-600"
              title={t("মুছুন")}
              onClick={() => confirm(t("\"{0}\" ক্যাটাগরি মুছবেন? প্রোডাক্টগুলো থেকে যাবে, শুধু ক্যাটাগরি খালি হবে।", c.name)) && go(() => deleteCategoryAction(c.id), t("মুছে ফেলা হয়েছে"))}
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const name = String(new FormData(form).get("name"));
          go(async () => {
            const r = await safe(addCategoryAction(name));
            if (r.ok) form.reset();
            return r;
          }, t("যোগ হয়েছে"));
        }}
      >
        <input name="name" className="input max-w-xs" placeholder={t("নতুন ক্যাটাগরি")} required />
        <button className="btn-secondary" disabled={pending}>{t("যোগ করুন")}</button>
      </form>
      <div className="mt-2">{note}</div>
    </div>
  );
}

// রসিদের লোগো: ব্রাউজারেই কেটে ছোট করে (সর্বোচ্চ ৩০০ পিক্সেল) সার্ভারে পাঠানো হয়।
// একই লোগোর একটা বর্গ অংশ দোকানের ছবি (মেনুতে)।
export function LogoForm({ logo, crop }: { logo: string | null; crop: LogoCrop | null }) {
  const { pending, go, note } = useAction();
  const [preview, setPreview] = useState<string | null>(logo);
  const [shopCrop, setShopCrop] = useState<LogoCrop | null>(crop);
  const [cutting, setCutting] = useState<{ src: string; kind: "logo" | "shop"; revoke?: boolean } | null>(null);

  function closeCut() {
    if (cutting?.revoke) URL.revokeObjectURL(cutting.src);
    setCutting(null);
  }

  return (
    <div className="card space-y-3 p-4">
      <div className="font-semibold">{t("রসিদের লোগো ও দোকানের ছবি")}</div>
      <div className="flex flex-wrap items-start gap-4">
        <div className="space-y-1 text-center">
          <div className="flex h-24 w-24 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white">
            {preview ? <img src={preview} alt={t("লোগো")} className="max-h-20 max-w-20 object-contain" /> : <span className="text-xs text-slate-400">{t("লোগো নেই")}</span>}
          </div>
          <div className="text-xs text-slate-500">{t("রসিদে")}</div>
        </div>
        {preview && (
          <div className="space-y-1 text-center">
            <div className="nx-light h-24 w-24 rounded-xl border border-slate-200 bg-white" style={cropStyle(preview, shopCrop)} role="img" aria-label={t("দোকানের ছবি")} />
            <div className="text-xs text-slate-500">{t("মেনুতে দোকানের ছবি")}</div>
          </div>
        )}
        <div className="min-w-60 flex-1 space-y-2">
          <FileDrop
            compact
            accept="image/png,image/jpeg,image/webp"
            title={t("লোগো এখানে টেনে আনুন")}
            hint={t("PNG, JPG বা WEBP ছবি")}
            onFile={(f) => {
              if (!f.type.startsWith("image/")) return go(async () => ({ ok: false, error: t("ছবিটা পড়া যায়নি, PNG বা JPG দিন") }));
              setCutting({ src: URL.createObjectURL(f), kind: "logo", revoke: true });
            }}
          />
          {preview && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <button type="button" className="text-brand-700 underline" disabled={pending} onClick={() => setCutting({ src: preview, kind: "shop" })}>
                {t("দোকানের ছবি কেটে বসান")}
              </button>
              <button type="button" className="text-brand-700 underline" disabled={pending} onClick={() => setCutting({ src: preview, kind: "logo" })}>
                {t("লোগো কেটে বসান")}
              </button>
              <button
                type="button"
                className="text-red-600 underline"
                disabled={pending}
                onClick={() => {
                  setPreview(null);
                  setShopCrop(null);
                  go(() => saveLogoAction(null), t("লোগো সরানো হয়েছে"));
                }}
              >
                {t("লোগো সরান")}
              </button>
            </div>
          )}
          <p className="text-xs text-slate-500">{t("সাদা-কালো সহজ লোগো থার্মাল রসিদে সবচেয়ে ভালো আসে। একই লোগো মেনুতে দোকানের ছবি হিসেবে দেখায়।")}</p>
        </div>
      </div>
      {pending ? <p className="text-sm text-slate-500">{t("সেভ হচ্ছে...")}</p> : note}
      {cutting && (
        <ImageCropper
          src={cutting.src}
          title={cutting.kind === "shop" ? t("দোকানের ছবির জন্য অংশ বাছুন") : t("রসিদের লোগো কেটে বসান")}
          aspects={cutting.kind === "shop" ? [ASPECTS.square] : [ASPECTS.image, ASPECTS.square, ASPECTS.wide]}
          onCancel={closeCut}
          onDone={(box, img) => {
            if (cutting.kind === "shop") {
              const c = { x: box.x / img.naturalWidth, y: box.y / img.naturalHeight, w: box.w / img.naturalWidth, h: box.h / img.naturalHeight };
              setShopCrop(c);
              go(() => saveLogoCropAction(c), t("দোকানের ছবি সেভ হয়েছে"));
            } else {
              try {
                // থার্মাল প্রিন্টারে স্বচ্ছ অংশ সাদা থাকুক
                const data = cropToDataUrl(img, box, 300, { whiteBg: true, png: true, limit: 150_000 });
                setPreview(data);
                setShopCrop(null);
                go(() => saveLogoAction(data), t("লোগো সেভ হয়েছে"));
              } catch {
                go(async () => ({ ok: false, error: t("ছবিটা পড়া যায়নি, PNG বা JPG দিন") }));
              }
            }
            closeCut();
          }}
        />
      )}
    </div>
  );
}

// রসিদে পেমেন্টের QR (দোকানের নিজের বিকাশ/নগদ/Bangla QR-এর ছবি)
export function QrForm({ qr }: { qr: { data: string; label: string | null } | null }) {
  const { pending, go, note } = useAction();
  const [preview, setPreview] = useState<string | null>(qr?.data ?? null);
  const [label, setLabel] = useState(qr?.label ?? "");
  return (
    <div className="card space-y-3 p-4">
      <div className="font-semibold">{t("রসিদে পেমেন্টের QR")}</div>
      <p className="text-sm text-slate-500">{t("আপনার বিকাশ/নগদ মার্চেন্ট বা Bangla QR-এর ছবি দিন। রসিদের নিচে ছাপা হবে, কাস্টমার স্ক্যান করে টাকা দিতে পারবে। আলাদা কোনো সার্ভিস বা খরচ লাগে না।")}</p>
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex h-28 w-28 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white">
          {preview ? <img src={preview} alt="QR" className="max-h-24 max-w-24 object-contain" /> : <span className="text-xs text-slate-400">{t("QR নেই")}</span>}
        </div>
        <div className="min-w-60 flex-1 space-y-2">
          <FileDrop
            compact
            accept="image/png,image/jpeg,image/webp"
            title={t("QR-এর ছবি এখানে টেনে আনুন")}
            hint={t("স্ক্রিনশট বা ছবি, শুধু QR অংশটুকু থাকলে ভালো")}
            onFile={async (f) => {
              if (!f.type.startsWith("image/")) return go(async () => ({ ok: false, error: t("ছবিটা পড়া যায়নি, PNG বা JPG দিন") }));
              const data = await qrDataUrl(f);
              setPreview(data);
              go(() => saveQrAction(data, label), t("QR সেভ হয়েছে"));
            }}
          />
          <div className="flex gap-2">
            <input className="input" placeholder={t("QR-এর নিচে লেখা (যেমন: বিকাশ মার্চেন্ট 01XXXXXXXXX)")} value={label} onChange={(e) => setLabel(e.target.value)} />
            {preview && <button type="button" className="btn-secondary shrink-0" disabled={pending} onClick={() => go(() => saveQrAction(preview, label), t("সেভ হয়েছে"))}>{t("সেভ")}</button>}
          </div>
          {preview && (
            <button type="button" className="text-sm text-red-600 underline" disabled={pending} onClick={() => { setPreview(null); go(() => saveQrAction(null), t("QR সরানো হয়েছে")); }}>
              {t("QR সরান")}
            </button>
          )}
        </div>
      </div>
      {pending ? <p className="text-sm text-slate-500">{t("সেভ হচ্ছে...")}</p> : note}
    </div>
  );
}

// QR ঝাপসা না হয় তাই PNG, ৪০০px পর্যন্ত
async function qrDataUrl(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = url; });
    const scale = Math.min(1, 400 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.width * scale));
    c.height = Math.max(1, Math.round(img.height * scale));
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0, c.width, c.height);
    const png = c.toDataURL("image/png");
    return png.length < 280_000 ? png : c.toDataURL("image/jpeg", 0.9);
  } finally {
    URL.revokeObjectURL(url);
  }
}
