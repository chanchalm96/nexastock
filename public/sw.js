// NexaStock: নেট ছাড়া পাতা খোলার জন্য সার্ভিস ওয়ার্কার।
// পাতা (HTML): আগে নেট, না পেলে আগের বার রাখা কপি। JS/CSS/ফন্ট: একবার আনলে রেখে দেওয়া।
// API আর সেভ সবসময় নেট দিয়ে; নেট ছাড়া বিক্রি পাতার ভেতরেই জমা থাকে।
const PAGES = "nx-pages-v1";
const STATIC = "nx-static-v1";
// এই পাতাগুলো খোলা হলে রেখে দেওয়া হয়, যাতে নেট ছাড়াও খোলে
const KEEP = ["/", "/sales/new", "/sales/pending", "/sales", "/products", "/offline"];
const NET_WAIT = 6000;

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(PAGES)
      .then((c) => Promise.all(["/offline", "/sales/new", "/sales/pending"].map((u) => c.add(new Request(u, { credentials: "same-origin" })).catch(() => {}))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("nx-") && k !== PAGES && k !== STATIC).map((k) => caches.delete(k))))
      .then(trimStatic)
      .then(() => self.clients.claim()),
  );
});

// লগআউট হলে রাখা পাতা মুছে ফেলা (তাতে দোকানের তথ্য থাকে)
self.addEventListener("message", (e) => {
  if (e.data === "nx:clear-pages") e.waitUntil(caches.delete(PAGES));
});

// পুরোনো ডিপ্লয়ের ফাইল জমতে না দেওয়া: সবচেয়ে পুরোনোগুলো মুছে শেষ ৪০০টা রাখা
async function trimStatic() {
  const c = await caches.open(STATIC);
  const keys = await c.keys();
  if (keys.length > 400) await Promise.all(keys.slice(0, keys.length - 400).map((k) => c.delete(k)));
}

function timeout(ms) {
  return new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms));
}

async function page(req) {
  const url = new URL(req.url);
  const path = url.pathname;
  const keep = KEEP.includes(path);
  try {
    const res = await Promise.race([fetch(req), timeout(NET_WAIT)]);
    // লগইন পাতায় ফেরত পাঠালে বা ভুল হলে রাখা হয় না
    if (keep && res.ok && !res.redirected && res.type === "basic") {
      const copy = res.clone();
      caches.open(PAGES).then((c) => c.put(path, copy)).catch(() => {});
    }
    return res;
  } catch {
    const c = await caches.open(PAGES);
    return (await c.match(path)) || (await c.match("/offline")) || new Response("নেট নেই", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}

async function asset(req) {
  const c = await caches.open(STATIC);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) c.put(req, res.clone()).catch(() => {});
  return res;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === "navigate") return e.respondWith(page(req));
  if (url.pathname.startsWith("/_next/static/") || /\.(?:png|svg|ico|webmanifest|woff2?)$/.test(url.pathname)) return e.respondWith(asset(req));
});
