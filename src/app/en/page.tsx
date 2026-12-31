// ইংরেজি হোম পাতা (/en)
import type { Metadata } from "next";
import { Landing } from "@/components/landing";
import { landingMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = landingMetadata("en");

export default function EnglishHomePage() {
  return <Landing lang="en" />;
}
