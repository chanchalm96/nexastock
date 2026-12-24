// রসিদ সবসময় সাদা কাগজের মতো (ডার্ক মোডেও)
export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return <div className="nx-light min-h-dvh bg-white text-slate-900">{children}</div>;
}
