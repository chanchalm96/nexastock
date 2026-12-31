import type { Metadata } from "next";
// রসিদ সবসময় সাদা কাগজের মতো (ডার্ক মোডেও)

// দোকানের ভেতরের পাতা সার্চ ইঞ্জিনে যাবে না
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return <div className="nx-light min-h-dvh bg-white text-slate-900">{children}</div>;
}
