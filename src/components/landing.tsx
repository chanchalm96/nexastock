// সার্চ ইঞ্জিন আর নতুন ভিজিটরের জন্য পাবলিক হোম পাতা (বাংলা `/`, ইংরেজি `/en`)।
// লগইন করা দোকানদার `/`-এ ড্যাশবোর্ড দেখে (next.config-এর rewrite কুকি দেখে ঠিক করে)।
// কোনো ডাটাবেস বা ছবি নেই (নমুনা ছবিগুলো HTML), তাই পাতা হালকা আর দ্রুত।
import Link from "next/link";
import {
  ShoppingCart, Package, BookOpen, Truck, ChartColumn, Users, Phone, ArrowRight, CircleCheck,
  Languages, Camera, KeyRound, MessageCircle, ShieldAlert, Calculator, MapPin, Cloud, GraduationCap,
  Headphones, Smartphone, Monitor, Globe, Download, ShieldCheck, Bike, Shirt, Pill as PillIcon, ShoppingBasket, Cpu, Wrench, Store,
} from "lucide-react";
import { SITE_URL, SUPPORT_PHONE, landingCopy, type LandingLang } from "@/lib/site";
import { APP_APK_URL, APP_MIN_ANDROID, APP_SIZE_MB, APP_VERSION } from "@/lib/app-release";
import {
  PhoneMock, ReceiptMock, Pill, DuesMock, SearchMock, ReportsMock, PurchaseMock, RolesMock, SaleMock,
  NotebookMock, ImportMock, PrintMock,
} from "./landing-mock";

const TRUST_ICONS = [MapPin, Cloud, GraduationCap, Headphones];
const SHOP_ICONS = [Bike, Shirt, PillIcon, ShoppingBasket, Cpu, Wrench, Store];
const FEATURE_ICONS = [ShoppingCart, Package, BookOpen, ChartColumn, Truck, Users];
const UNIQUE_ICONS = [Languages, Camera, KeyRound, MessageCircle, ShieldAlert, Calculator];
const DEVICE_ICONS = [Smartphone, Monitor, Globe];

function Kicker({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return <p className={`text-sm font-semibold ${dark ? "text-brand-400" : "text-brand-700"}`}>{children}</p>;
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="mt-5 space-y-2">
      {items.map((b) => (
        <li key={b} className="flex items-start gap-2 text-slate-700"><CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden />{b}</li>
      ))}
    </ul>
  );
}

export function Landing({ lang }: { lang: LandingLang }) {
  const c = landingCopy[lang];
  const ui = c.ui;
  const home = lang === "bn" ? "/" : "/en";
  const other = lang === "bn" ? { href: "/en", label: "English", hl: "en" } : { href: "/", label: "বাংলা", hl: "bn" };
  const featureMocks = [<SaleMock key="s" ui={ui} />, <SearchMock key="p" ui={ui} />, <DuesMock key="d" ui={ui} withMsg={false} />, <ReportsMock key="r" ui={ui} />, <PurchaseMock key="b" ui={ui} />, <RolesMock key="u" ui={ui} />];

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "NexaStock",
      url: lang === "bn" ? SITE_URL : `${SITE_URL}/en`,
      applicationCategory: "BusinessApplication",
      applicationSubCategory: "Point of Sale, Inventory and Accounting",
      operatingSystem: "Web, Android",
      downloadUrl: `${SITE_URL}${APP_APK_URL}`,
      softwareVersion: APP_VERSION,
      inLanguage: ["bn", "en"],
      description: c.metaDescription,
      image: `${SITE_URL}/og.png`,
      offers: { "@type": "Offer", price: "0", priceCurrency: "BDT", description: c.offerText },
      featureList: [...c.features, ...c.unique].map((f) => f.title),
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
    { "@context": "https://schema.org", "@type": "WebSite", name: "NexaStock", url: SITE_URL, inLanguage: lang },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: c.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];

  const spot = [
    { b: c.offline, mock: (
      <div className="relative flex flex-col items-center gap-3">
        <Pill icon="offline" text={ui.offlineSaved} />
        <ReceiptMock ui={ui} compact />
        <Pill icon="synced" text={ui.synced} tone="light" />
      </div>
    ) },
    { b: c.dues, mock: <DuesMock ui={ui} /> },
    { b: c.print, mock: <PrintMock ui={ui} /> },
    { b: c.switchBlock, mock: <ImportMock lang={lang} /> },
  ];

  return (
    <div lang={lang} className="min-h-dvh overflow-x-clip bg-white text-slate-900">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <header className="sticky top-0 z-30 border-b border-white/10 bg-ink-900/95 text-white backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3" aria-label="NexaStock">
          <Link href={home} className="shrink-0" aria-label="NexaStock">
            <img src="/brand/logo-dark.svg" alt="NexaStock" width={140} height={28} className="h-7 w-auto" />
          </Link>
          <div className="flex items-center gap-1 text-sm sm:gap-2">
            <a href="#features" className="hidden px-2 py-1 text-ink-300 hover:text-white lg:inline">{c.nav.features}</a>
            <a href="#why" className="hidden px-2 py-1 text-ink-300 hover:text-white lg:inline">{c.nav.why}</a>
            <a href="#faq" className="hidden px-2 py-1 text-ink-300 hover:text-white lg:inline">{c.nav.faq}</a>
            <a href="#app" className="flex items-center gap-1 rounded-lg px-2 py-1 text-ink-300 hover:text-white" aria-label={c.app.heroLink}><Smartphone className="h-4 w-4" aria-hidden /><span className="hidden sm:inline">{c.app.nav}</span></a>
            <Link href={other.href} hrefLang={other.hl} className="px-2 py-1 text-ink-300 hover:text-white">{other.label}</Link>
            <Link href="/login" className="hidden px-2 py-1 font-medium text-white sm:inline">{c.nav.login}</Link>
            <Link href="/signup" className="btn-primary px-3 py-1.5 text-sm">{c.nav.signup}</Link>
          </div>
        </nav>
      </header>

      <main>
        {/* শুরু */}
        <section className="relative bg-ink-900 text-white">
          <div className="pointer-events-none absolute inset-0 opacity-60" style={{ background: "radial-gradient(60% 60% at 80% 30%, rgba(2,210,134,.28), transparent 70%), radial-gradient(40% 50% at 10% 90%, rgba(2,210,134,.14), transparent 70%)" }} aria-hidden />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pt-12 pb-24 md:grid-cols-[1.05fr_1fr] md:pt-16 md:pb-32">
            <div>
              <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm text-brand-400">
                <span className="h-2 w-2 rounded-full bg-brand-400" aria-hidden /> {c.hero.badge}
              </p>
              <h1 className="text-[2rem] leading-[1.15] font-bold sm:text-5xl sm:leading-[1.12]">
                {c.hero.h1a}
                <span className="block text-brand-400">{c.hero.h1b}</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg text-ink-300">{c.hero.lead}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/signup" className="btn-primary px-6 py-3 text-lg">
                  {c.hero.cta} <ArrowRight className="h-5 w-5" aria-hidden />
                </Link>
                <Link href="/login" className="btn border border-white/25 px-6 py-3 text-lg text-white hover:bg-white/10">{c.hero.cta2}</Link>
              </div>
              <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <a href={APP_APK_URL} download="nexastock.apk" className="inline-flex items-center gap-1.5 rounded-full border border-brand-400/40 bg-brand-400/10 px-3 py-1.5 font-medium text-brand-400 hover:bg-brand-400/20"><Download className="h-4 w-4" aria-hidden />{c.app.heroLink}</a>
                <a href="#app" className="text-ink-400 underline-offset-2 hover:text-white hover:underline">{c.app.howTo}</a>
              </p>
              <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-300">
                {c.hero.ticks.map((tk) => (
                  <li key={tk} className="flex items-center gap-1.5"><CircleCheck className="h-4 w-4 text-brand-400" aria-hidden />{tk}</li>
                ))}
              </ul>
            </div>

            <div className="relative mx-auto w-full max-w-md">
              <PhoneMock ui={ui} />
              <div className="absolute -top-4 -left-1 hidden sm:block lg:-left-12"><Pill icon="offline" text={ui.offlineSaved} tone="light" /></div>
              <div className="absolute -bottom-6 left-0 origin-bottom-left scale-[.8] -rotate-3 sm:-left-6 sm:scale-90 lg:-left-16 lg:scale-100"><ReceiptMock ui={ui} /></div>
              <div className="absolute top-1/3 -right-4 hidden origin-right scale-90 sm:block lg:-right-14 lg:scale-100"><Pill icon="synced" text={ui.synced} /></div>
              <p className="mt-10 text-center text-xs text-ink-400">{ui.sample}</p>
            </div>
          </div>
        </section>

        {/* ভরসার কারণ */}
        <section className="relative z-10 mx-auto -mt-14 max-w-6xl px-4">
          <div className="grid gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xl sm:grid-cols-2 lg:grid-cols-4">
            {c.trust.map((t, i) => {
              const Icon = TRUST_ICONS[i];
              return (
                <div key={t.title} className="flex gap-3 rounded-2xl p-2">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50"><Icon className="h-5 w-5 text-brand-700" aria-hidden /></span>
                  <div>
                    <h2 className="font-semibold">{t.title}</h2>
                    <p className="text-sm text-slate-600">{t.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* কোন দোকানে */}
        <section className="mx-auto max-w-6xl px-4 pt-16 pb-8">
          <h2 className="text-center text-2xl font-bold sm:text-3xl">{c.shopsTitle}</h2>
          <ul className="mt-6 flex flex-wrap justify-center gap-2.5">
            {c.shops.map((s, i) => {
              const Icon = SHOP_ICONS[i];
              return (
                <li key={s} className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm shadow-sm">
                  <Icon className="h-4 w-4 text-brand-700" aria-hidden /> {s}
                </li>
              );
            })}
          </ul>
          <p className="mx-auto mt-5 max-w-2xl text-center text-slate-600">{c.shopsNote}</p>
        </section>

        {/* ফিচার */}
        <section id="features" className="scroll-mt-20 py-14">
          <div className="mx-auto max-w-6xl px-4">
            <div className="text-center">
              <Kicker>{c.featuresKicker}</Kicker>
              <h2 className="mt-1 text-2xl font-bold sm:text-4xl">{c.featuresTitle}</h2>
              <p className="mx-auto mt-3 max-w-2xl text-slate-600">{c.featuresLead}</p>
            </div>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {c.features.map((f, i) => {
                const Icon = FEATURE_ICONS[i];
                return (
                  <article key={f.title} className="card flex flex-col overflow-hidden">
                    <div className="flex h-56 items-center justify-center bg-gradient-to-br from-brand-50 to-slate-50 p-4">{featureMocks[i]}</div>
                    <div className="p-5">
                      <h3 className="flex items-center gap-2 text-lg font-semibold"><Icon className="h-5 w-5 text-brand-700" aria-hidden />{f.title}</h3>
                      <p className="mt-1.5 text-slate-600">{f.text}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* কেন */}
        <section id="why" className="scroll-mt-20 bg-ink-900 py-16 text-white">
          <div className="mx-auto max-w-6xl px-4">
            <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.15fr]">
              <div>
                <Kicker dark>{c.uniqueKicker}</Kicker>
                <h2 className="mt-1 text-2xl font-bold sm:text-4xl">{c.uniqueTitle}</h2>
                <p className="mt-3 text-ink-300">{c.uniqueLead}</p>
                <div className="mt-8 flex flex-col gap-4 text-ink-900 sm:flex-row lg:flex-col">
                  <SearchMock ui={ui} />
                  <NotebookMock ui={ui} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {c.unique.map((u, i) => {
                  const Icon = UNIQUE_ICONS[i];
                  return (
                    <div key={u.title} className="rounded-2xl border border-white/10 bg-white/5 p-5">
                      <Icon className="h-6 w-6 text-brand-400" aria-hidden />
                      <h3 className="mt-3 font-semibold">{u.title}</h3>
                      <p className="mt-1 text-sm text-ink-300">{u.text}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* বিস্তারিত: নেট ছাড়া, বাকি, রসিদ, চলে আসা */}
        <section className="mx-auto max-w-6xl space-y-16 px-4 py-16 md:space-y-24 md:py-24">
          {spot.map(({ b, mock }, i) => (
            <div key={b.title} className="grid items-center gap-10 md:grid-cols-2">
              <div className={i % 2 ? "md:order-2" : ""}>
                <Kicker>{b.kicker}</Kicker>
                <h2 className="mt-1 text-2xl font-bold sm:text-3xl">{b.title}</h2>
                <p className="mt-3 text-lg text-slate-600">{b.text}</p>
                <Bullets items={b.bullets} />
              </div>
              <div className={`flex min-h-64 items-center justify-center rounded-3xl bg-gradient-to-br from-brand-50 to-slate-100 p-8 ${i % 2 ? "md:order-1" : ""}`}>{mock}</div>
            </div>
          ))}
        </section>

        {/* শুরু করার ধাপ */}
        <section className="bg-brand-50 py-16">
          <div className="mx-auto max-w-6xl px-4">
            <div className="text-center">
              <h2 className="text-2xl font-bold sm:text-4xl">{c.stepsTitle}</h2>
              <p className="mx-auto mt-3 max-w-xl text-slate-600">{c.stepsLead}</p>
            </div>
            <ol className="mt-10 grid gap-5 md:grid-cols-3">
              {c.steps.map((s, i) => (
                <li key={s.title} className="relative rounded-2xl bg-white p-6 shadow-sm">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-500 text-lg font-bold text-ink-900">{c.digits[i]}</span>
                  <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-1 text-slate-600">{s.text}</p>
                </li>
              ))}
            </ol>
            <div className="mt-10 text-center">
              <Link href="/signup" className="btn-primary px-7 py-3 text-lg">{c.hero.cta} <ArrowRight className="h-5 w-5" aria-hidden /></Link>
              <p className="mt-2 text-sm text-slate-600">{c.offerText}</p>
            </div>
          </div>
        </section>

        {/* ডিভাইস */}
        <section className="mx-auto max-w-6xl px-4 py-16">
          <div className="text-center">
            <h2 className="text-2xl font-bold sm:text-3xl">{c.devicesTitle}</h2>
            <p className="mx-auto mt-3 max-w-2xl text-slate-600">{c.devicesLead}</p>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {c.devices.map((d, i) => {
              const Icon = DEVICE_ICONS[i];
              return (
                <div key={d.title} className="card p-6 text-center">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50"><Icon className="h-6 w-6 text-brand-700" aria-hidden /></span>
                  <h3 className="mt-3 text-lg font-semibold">{d.title}</h3>
                  <p className="mt-1 text-slate-600">{d.text}</p>
                  {i === 2 && <a href="#app" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"><Download className="h-4 w-4" aria-hidden />{c.app.deviceLink}</a>}
                </div>
              );
            })}
          </div>
        </section>

        {/* Android অ্যাপ নামানো */}
        <section id="app" className="scroll-mt-20 mx-auto max-w-6xl px-4 pb-16">
          <div className="grid gap-8 overflow-hidden rounded-3xl bg-ink-900 p-6 text-white md:grid-cols-[1.1fr_1fr] md:p-10">
            <div>
              <Kicker dark>{c.app.kicker}</Kicker>
              <h2 className="mt-2 text-2xl font-bold sm:text-3xl">{c.app.title}</h2>
              <p className="mt-3 text-ink-300">{c.app.text}</p>
              <ul className="mt-5 space-y-2">
                {c.app.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2 text-ink-300"><CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-400" aria-hidden />{b}</li>
                ))}
              </ul>
              <a href={APP_APK_URL} download="nexastock.apk" className="btn-primary mt-7 px-6 py-3 text-lg">
                <Download className="h-5 w-5" aria-hidden /> {c.app.button}
              </a>
              <p className="mt-3 text-sm text-ink-400">{c.app.meta(APP_VERSION, APP_SIZE_MB, APP_MIN_ANDROID)}</p>
            </div>
            <div className="rounded-2xl bg-white p-5 text-slate-900 sm:p-6">
              <h3 className="font-semibold">{c.app.stepsTitle}</h3>
              <ol className="mt-4 space-y-3">
                {c.app.steps.map((st, i) => (
                  <li key={st} className="flex gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-500 text-sm font-bold text-ink-900">{c.digits[i] ?? i + 1}</span>
                    <span className="text-slate-700">{st}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-5 flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{c.app.note}</p>
            </div>
          </div>
        </section>

        {/* প্রশ্ন */}
        <section id="faq" className="scroll-mt-20 bg-slate-50 py-16">
          <div className="mx-auto max-w-3xl px-4">
            <h2 className="text-center text-2xl font-bold sm:text-3xl">{c.faqTitle}</h2>
            <div className="mt-8 space-y-3">
              {c.faq.map((f) => (
                <details key={f.q} className="card group p-4">
                  <summary className="cursor-pointer list-none font-semibold marker:hidden">
                    <span className="flex items-center justify-between gap-3">{f.q}<span className="text-xl leading-none text-brand-700 transition group-open:rotate-45">+</span></span>
                  </summary>
                  <p className="mt-2 text-slate-600">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* শেষ ডাক */}
        <section className="mx-auto max-w-6xl px-4 py-16">
          <div className="relative overflow-hidden rounded-3xl bg-brand-500 p-8 text-ink-900 md:p-12">
            <div className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-white/20" aria-hidden />
            <div className="relative grid items-center gap-8 md:grid-cols-[1.4fr_1fr]">
              <div>
                <h2 className="text-2xl font-bold sm:text-4xl">{c.finalTitle}</h2>
                <p className="mt-2 text-lg">{c.finalText}</p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href="/signup" className="btn bg-ink-900 px-6 py-3 text-lg font-semibold text-white hover:bg-ink-800">{c.hero.cta} <ArrowRight className="h-5 w-5" aria-hidden /></Link>
                  <a href={`tel:${SUPPORT_PHONE}`} className="btn border border-ink-900/30 px-6 py-3 text-lg hover:bg-white/30"><Phone className="h-5 w-5" aria-hidden /> {c.phoneShown}</a>
                </div>
              </div>
              <div className="rounded-2xl bg-white/90 p-5">
                <h3 className="font-semibold">{c.contactTitle}</h3>
                <p className="mt-1 text-sm text-slate-700">{c.contactText}</p>
                <p className="mt-3 text-xl font-bold">{c.phoneShown}</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-ink-900 pt-12 pb-24 text-sm text-ink-400 md:pb-10">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 md:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <img src="/brand/logo-dark.svg" alt="NexaStock" width={140} height={28} className="h-7 w-auto" />
            <p className="mt-3 max-w-sm">{c.footerAbout}</p>
          </div>
          <nav className="flex flex-col gap-2" aria-label="footer">
            <Link href="/signup" className="hover:text-white">{c.nav.signup}</Link>
            <Link href="/login" className="hover:text-white">{c.nav.login}</Link>
            <a href={APP_APK_URL} download="nexastock.apk" className="flex items-center gap-1.5 hover:text-white"><Download className="h-4 w-4" aria-hidden />{c.app.heroLink}</a>
            <Link href={other.href} hrefLang={other.hl} className="hover:text-white">{other.label}</Link>
          </nav>
          <div>
            <a href={`tel:${SUPPORT_PHONE}`} className="flex items-center gap-2 hover:text-white"><Phone className="h-4 w-4" aria-hidden /> {c.phoneShown}</a>
          </div>
        </div>
        <p className="mx-auto mt-10 max-w-6xl border-t border-white/10 px-4 pt-6">© {new Date().getFullYear()} NexaStock. {c.footer}</p>
      </footer>

      {/* ফোনে নিচে স্থির বোতাম */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-3 backdrop-blur md:hidden">
        <Link href="/signup" className="btn-primary w-full py-3 text-base">{c.mobileCta} <ArrowRight className="h-5 w-5" aria-hidden /></Link>
      </div>
    </div>
  );
}
