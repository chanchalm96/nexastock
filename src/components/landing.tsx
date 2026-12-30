// সার্চ ইঞ্জিন আর নতুন ভিজিটরের জন্য পাবলিক হোম পাতা (বাংলা `/`, ইংরেজি `/en`)।
// লগইন করা দোকানদার `/`-এ ড্যাশবোর্ড দেখে (next.config-এর rewrite কুকি দেখে ঠিক করে)।
// এখানে কোনো ডাটাবেস বা কুকি নেই, তাই পাতা হালকা আর দ্রুত।
import Link from "next/link";
import {
  ShoppingCart, Package, BookOpen, Truck, Wallet, ChartColumn, WifiOff, Smartphone, Users,
  Printer, MessageCircle, Camera, FileSpreadsheet, ScanBarcode, Languages, CircleCheck, Phone,
  ArrowRight, Store, ClipboardList, CalendarClock,
} from "lucide-react";
import { SITE_URL, SUPPORT_PHONE, landingCopy, type LandingLang } from "@/lib/site";

const FEATURE_ICONS = [ShoppingCart, Package, BookOpen, Truck, Wallet, ChartColumn, ClipboardList, Users, Camera];
const WHY_ICONS = [WifiOff, Smartphone, MessageCircle, Printer, ScanBarcode, Languages, CalendarClock, FileSpreadsheet];

export function Landing({ lang }: { lang: LandingLang }) {
  const c = landingCopy[lang];
  const other = lang === "bn" ? { href: "/en", label: "English" } : { href: "/", label: "বাংলা" };
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "NexaStock",
      url: lang === "bn" ? SITE_URL : `${SITE_URL}/en`,
      applicationCategory: "BusinessApplication",
      applicationSubCategory: "Point of Sale, Inventory and Accounting",
      operatingSystem: "Web, Android",
      inLanguage: ["bn", "en"],
      description: c.metaDescription,
      image: `${SITE_URL}/og.png`,
      offers: { "@type": "Offer", price: "0", priceCurrency: "BDT", description: c.offerText },
      featureList: c.features.map((f) => f.title),
      areaServed: { "@type": "Country", name: "Bangladesh" },
      publisher: { "@id": `${SITE_URL}/#org` },
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${SITE_URL}/#org`,
      name: "NexaStock",
      url: SITE_URL,
      logo: `${SITE_URL}/icon-512.png`,
      contactPoint: { "@type": "ContactPoint", telephone: "+88" + SUPPORT_PHONE, contactType: "customer support", areaServed: "BD", availableLanguage: ["Bengali", "English"] },
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "NexaStock",
      url: SITE_URL,
      inLanguage: lang,
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: c.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];

  return (
    <div lang={lang} className="min-h-dvh bg-white text-slate-900">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <header className="sticky top-0 z-20 border-b border-slate-100 bg-white/90 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3" aria-label="NexaStock">
          <Link href={lang === "bn" ? "/" : "/en"} className="shrink-0" aria-label="NexaStock">
            <img src="/brand/logo-light.svg" alt="NexaStock" width={140} height={28} className="h-7 w-auto" />
          </Link>
          <div className="flex items-center gap-1 text-sm sm:gap-3">
            <a href="#features" className="hidden px-2 py-1 text-slate-600 hover:text-slate-900 md:inline">{c.nav.features}</a>
            <a href="#faq" className="hidden px-2 py-1 text-slate-600 hover:text-slate-900 md:inline">{c.nav.faq}</a>
            <Link href={other.href} hrefLang={lang === "bn" ? "en" : "bn"} className="px-2 py-1 text-slate-600 hover:text-slate-900">{other.label}</Link>
            <Link href="/login" className="px-2 py-1 font-medium text-slate-700 hover:text-slate-900">{c.nav.login}</Link>
            <Link href="/signup" className="btn-primary px-3 py-1.5 text-sm">{c.nav.signup}</Link>
          </div>
        </nav>
      </header>

      <main>
        {/* শুরু */}
        <section className="bg-gradient-to-b from-brand-50 to-white">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-2 md:py-20">
            <div>
              <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-medium text-brand-700 shadow-sm">
                <Store className="h-4 w-4" aria-hidden /> {c.badge}
              </p>
              <h1 className="text-3xl leading-tight font-bold sm:text-4xl md:text-5xl">{c.h1}</h1>
              <p className="mt-4 text-lg text-slate-600">{c.lead}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/signup" className="btn-primary px-5 py-3 text-lg">
                  {c.cta} <ArrowRight className="h-5 w-5" aria-hidden />
                </Link>
                <Link href="/login" className="btn-secondary px-5 py-3 text-lg">{c.nav.login}</Link>
              </div>
              <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
                {c.ticks.map((tk) => (
                  <li key={tk} className="flex items-center gap-1.5"><CircleCheck className="h-4 w-4 text-brand-700" aria-hidden />{tk}</li>
                ))}
              </ul>
            </div>

            {/* নমুনা ড্যাশবোর্ড (ছবি নয়, হালকা HTML) */}
            <div className="mx-auto w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-4 shadow-xl" aria-hidden>
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-semibold">{c.mock.title}</span>
                <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700">{c.mock.today}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {c.mock.cards.map((m) => (
                  <div key={m.label} className="rounded-2xl bg-slate-50 p-3">
                    <div className="text-xs text-slate-500">{m.label}</div>
                    <div className="mt-1 text-lg font-bold">{m.value}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex h-24 items-end gap-1.5 rounded-2xl bg-slate-50 p-3">
                {[40, 65, 50, 80, 60, 95, 75].map((h, i) => (
                  <div key={i} className="flex-1 rounded-t bg-brand-400" style={{ height: `${h}%` }} />
                ))}
              </div>
              <div className="mt-3 space-y-2">
                {c.mock.rows.map((r) => (
                  <div key={r.name} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-sm">
                    <span>{r.name}</span>
                    <span className="font-semibold">{r.amount}</span>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-center text-[11px] text-slate-400">{c.mock.note}</p>
            </div>
          </div>
        </section>

        {/* কোন দোকানে চলে */}
        <section className="mx-auto max-w-6xl px-4 py-10">
          <h2 className="text-center text-xl font-semibold sm:text-2xl">{c.shopsTitle}</h2>
          <ul className="mt-5 flex flex-wrap justify-center gap-2">
            {c.shops.map((s) => (
              <li key={s} className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm">{s}</li>
            ))}
          </ul>
          <p className="mx-auto mt-4 max-w-2xl text-center text-slate-600">{c.shopsNote}</p>
        </section>

        {/* ফিচার */}
        <section id="features" className="bg-slate-50 py-14">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-center text-2xl font-bold sm:text-3xl">{c.featuresTitle}</h2>
            <p className="mx-auto mt-3 max-w-2xl text-center text-slate-600">{c.featuresLead}</p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {c.features.map((f, i) => {
                const Icon = FEATURE_ICONS[i % FEATURE_ICONS.length];
                return (
                  <article key={f.title} className="card p-5">
                    <Icon className="h-7 w-7 text-brand-700" aria-hidden />
                    <h3 className="mt-3 text-lg font-semibold">{f.title}</h3>
                    <p className="mt-1 text-slate-600">{f.text}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* কেন */}
        <section className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="text-center text-2xl font-bold sm:text-3xl">{c.whyTitle}</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {c.why.map((w, i) => {
              const Icon = WHY_ICONS[i % WHY_ICONS.length];
              return (
                <div key={w.title} className="rounded-2xl border border-slate-200 p-4">
                  <Icon className="h-6 w-6 text-brand-700" aria-hidden />
                  <h3 className="mt-2 font-semibold">{w.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{w.text}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* শুরু করার ধাপ */}
        <section className="bg-brand-50 py-14">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-center text-2xl font-bold sm:text-3xl">{c.stepsTitle}</h2>
            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {c.steps.map((s, i) => (
                <li key={s.title} className="rounded-2xl bg-white p-5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-500 font-bold text-ink-900">{c.digits[i]}</span>
                  <h3 className="mt-3 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-1 text-slate-600">{s.text}</p>
                </li>
              ))}
            </ol>
            <div className="mt-8 text-center">
              <Link href="/signup" className="btn-primary px-6 py-3 text-lg">{c.cta}</Link>
              <p className="mt-2 text-sm text-slate-600">{c.offerText}</p>
            </div>
          </div>
        </section>

        {/* প্রশ্ন */}
        <section id="faq" className="mx-auto max-w-3xl px-4 py-14">
          <h2 className="text-center text-2xl font-bold sm:text-3xl">{c.faqTitle}</h2>
          <div className="mt-6 space-y-3">
            {c.faq.map((f) => (
              <details key={f.q} className="card group p-4">
                <summary className="cursor-pointer list-none font-semibold marker:hidden">
                  <span className="flex items-center justify-between gap-3">{f.q}<span className="text-brand-700 transition group-open:rotate-45">+</span></span>
                </summary>
                <p className="mt-2 text-slate-600">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* যোগাযোগ */}
        <section className="mx-auto max-w-6xl px-4 pb-16">
          <div className="flex flex-col items-center justify-between gap-4 rounded-3xl bg-ink-900 p-8 text-center md:flex-row md:text-left">
            <div>
              <h2 className="text-2xl font-bold text-white">{c.contactTitle}</h2>
              <p className="mt-1 text-ink-300">{c.contactText}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <a href={`tel:${SUPPORT_PHONE}`} className="btn border border-ink-500 px-5 py-3 text-white hover:bg-ink-800">
                <Phone className="h-5 w-5" aria-hidden /> {c.phoneShown}
              </a>
              <Link href="/signup" className="btn-primary px-5 py-3">{c.cta}</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-100 py-8 text-sm text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 md:flex-row">
          <p>© {new Date().getFullYear()} NexaStock. {c.footer}</p>
          <nav className="flex gap-4" aria-label="footer">
            <Link href="/signup" className="hover:text-slate-800">{c.nav.signup}</Link>
            <Link href="/login" className="hover:text-slate-800">{c.nav.login}</Link>
            <Link href={other.href} hrefLang={lang === "bn" ? "en" : "bn"} className="hover:text-slate-800">{other.label}</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
