import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// শুধু পাবলিক পাতা। দোকানের ভেতরের পাতা আর রসিদ এখানে নেই।
export default function sitemap(): MetadataRoute.Sitemap {
  const updated = new Date("2026-12-30");
  const langs = { bn: SITE_URL, en: `${SITE_URL}/en` };
  return [
    { url: SITE_URL, lastModified: updated, changeFrequency: "weekly", priority: 1, alternates: { languages: langs } },
    { url: `${SITE_URL}/en`, lastModified: updated, changeFrequency: "weekly", priority: 0.9, alternates: { languages: langs } },
    { url: `${SITE_URL}/signup`, lastModified: updated, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/login`, lastModified: updated, changeFrequency: "yearly", priority: 0.3 },
  ];
}
