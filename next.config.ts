import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Hostinger-এর বিল্ড সার্ভার লোকাল TCP সংযোগ আটকায়, তাই PostCSS worker thread-এ চালানো
    turbopackPluginRuntimeStrategy: "workerThreads",
  },
};

export default nextConfig;
