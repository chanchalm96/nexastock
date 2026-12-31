import type { Metadata } from "next";
import { SITE_URL, landingCopy, type LandingLang } from "./site";

// হোম পাতার টাইটেল, বিবরণ, Open Graph আর ভাষার বিকল্প (hreflang)
export function landingMetadata(lang: LandingLang): Metadata {
  const c = landingCopy[lang];
  const url = lang === "bn" ? SITE_URL : `${SITE_URL}/en`;
  return {
    title: { absolute: c.title },
    description: c.metaDescription,
    alternates: {
      canonical: url,
      languages: { bn: SITE_URL, en: `${SITE_URL}/en`, "x-default": SITE_URL },
    },
    openGraph: {
      type: "website",
      url,
      siteName: "NexaStock",
      title: c.title,
      description: c.metaDescription,
      locale: c.ogLocale,
      alternateLocale: lang === "bn" ? ["en_US"] : ["bn_BD"],
      images: [{ url: "/og.png", width: 1200, height: 630, alt: "NexaStock" }],
    },
    twitter: { card: "summary_large_image", title: c.title, description: c.metaDescription, images: ["/og.png"] },
    robots: { index: true, follow: true },
  };
}
