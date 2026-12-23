import type { Metadata, Viewport } from "next";
import { Hind_Siliguri } from "next/font/google";
import "./globals.css";

const bn = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bn",
  display: "swap",
});

export const metadata: Metadata = {
  title: "NexaStock",
  description: "দোকানের হিসাব আর স্টক",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "NexaStock", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#0b8664",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" className={bn.variable}>
      <body>{children}</body>
    </html>
  );
}
