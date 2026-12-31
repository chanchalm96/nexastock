import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// সব সার্চ ইঞ্জিন আর AI সহকারী (ChatGPT, Claude, Perplexity, Gemini ইত্যাদি) পাবলিক পাতা পড়তে পারে।
// দোকানের ভেতরের পাতা লগইন ছাড়া খোলে না, আর সেগুলোতে noindex আছে।
// রসিদের লিঙ্ক (/r, /s) এখানে আটকানো হয়নি, যাতে বট পাতার noindex দেখে ইনডেক্স থেকে বাদ রাখে।
const PRIVATE = ["/api/", "/admin", "/offline", "/download/"];
const AI_BOTS = [
  "GPTBot", "OAI-SearchBot", "ChatGPT-User",
  "ClaudeBot", "Claude-SearchBot", "Claude-User", "anthropic-ai",
  "PerplexityBot", "Perplexity-User",
  "Google-Extended", "Applebot", "Applebot-Extended", "Bingbot",
  "meta-externalagent", "Amazonbot", "DuckAssistBot", "cohere-ai", "MistralAI-User",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      { userAgent: AI_BOTS, allow: "/", disallow: PRIVATE },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
