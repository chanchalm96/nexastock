export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-brand-50 to-white p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="text-3xl font-bold text-brand-700">Nexastock</div>
          <div className="text-slate-500">দোকানের হিসাব আর স্টক</div>
        </div>
        {children}
      </div>
    </main>
  );
}
