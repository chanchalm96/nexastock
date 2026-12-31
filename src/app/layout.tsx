import type { Metadata, Viewport } from "next";
import { Hind_Siliguri } from "next/font/google";
import "./globals.css";
import { getTheme, initLang } from "@/lib/i18n-server";
import { I18nProvider } from "@/components/i18n-provider";

const bn = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bn",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://nexastock.com"),
  title: { default: "NexaStock", template: "%s | NexaStock" },
  description: "বাংলাদেশের দোকানের জন্য বাংলায় POS, স্টক আর হিসাবের সফটওয়্যার।",
  applicationName: "NexaStock",
  openGraph: { siteName: "NexaStock", type: "website", images: [{ url: "/og.png", width: 1200, height: 630, alt: "NexaStock" }] },
  manifest: "/manifest.webmanifest",
  icons: { icon: [{ url: "/favicon.ico", sizes: "any" }, { url: "/icon.svg", type: "image/svg+xml" }], apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "NexaStock", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#02d286",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [lang, theme] = await Promise.all([initLang(), getTheme()]);
  return (
    <html lang={lang} className={`${bn.variable} ${theme === "dark" ? "dark" : ""}`} suppressHydrationWarning>
      <body>
        <I18nProvider lang={lang}>{children}</I18nProvider>
      </body>
    </html>
  );
}
