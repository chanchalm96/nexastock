// পাতা বদলানোর সাথে সাথে এটা দেখায়, সার্ভার থেকে আসল পাতা আসা পর্যন্ত। আগে আগের পাতাই দাঁড়িয়ে থাকত, মনে হতো চাপ পড়েনি।
export default function AppLoading() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse space-y-4 p-4" aria-busy="true">
      <div className="h-7 w-48 rounded-lg bg-slate-200" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-2xl bg-slate-200" />
        ))}
      </div>
      <div className="h-64 rounded-2xl bg-slate-200" />
    </div>
  );
}
