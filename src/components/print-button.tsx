"use client";

export function PrintButton({ label = "🖨 প্রিন্ট" }: { label?: string }) {
  return <button className="btn-secondary no-print" onClick={() => window.print()}>{label}</button>;
}
