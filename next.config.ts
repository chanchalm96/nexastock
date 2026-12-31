import type { NextConfig } from "next";

const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  compress: true,
  experimental: {
    // Hostinger-এর বিল্ড সার্ভার লোকাল TCP সংযোগ আটকায়, তাই PostCSS worker thread-এ চালানো
    turbopackPluginRuntimeStrategy: "workerThreads",
  },
  async rewrites() {
    return {
      // লগইন কুকি না থাকলে `/`-এ পাবলিক হোম পাতা (সার্চ ইঞ্জিন আর নতুন ভিজিটর এটা দেখে)।
      // কুকি থাকলে আগের মতো ড্যাশবোর্ড; কুকি পুরোনো হলে ড্যাশবোর্ড নিজেই লগইনে পাঠায়।
      beforeFiles: [{ source: "/", missing: [{ type: "cookie", key: "nx_session" }], destination: "/welcome" }],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    // /welcome শুধু ভেতরের ঠিকানা; সরাসরি এলে আসল ঠিকানায়
    return [{ source: "/welcome", destination: "/", permanent: true }];
  },
  async headers() {
    return [
      // রসিদ/স্টেটমেন্টের লিঙ্ক, API, অ্যাডমিন: সার্চে যাবে না
      { source: "/r/:path*", headers: noindex },
      { source: "/s/:path*", headers: noindex },
      { source: "/api/:path*", headers: noindex },
      { source: "/admin/:path*", headers: noindex },
      { source: "/admin", headers: noindex },
      { source: "/download/:path*", headers: noindex },
      // public ফোল্ডারের ছবি, লোগো, আইকন: এক সপ্তাহ ব্রাউজারে রাখা (নাম বদলায় না বলে নিরাপদ)
      { source: "/brand/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
      { source: "/:file(icon.svg|icon-192.png|icon-512.png|icon-maskable-512.png|apple-touch-icon.png|favicon-32.png|og.png)", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
    ];
  },
};

export default nextConfig;
