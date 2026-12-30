// বাংলা হোম পাতা। ঠিকানা `/`: লগইন কুকি না থাকলে next.config-এর rewrite এখানে আনে।
import type { Metadata } from "next";
import { Landing } from "@/components/landing";
import { landingMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = landingMetadata("bn");

export default function WelcomePage() {
  return <Landing lang="bn" />;
}
