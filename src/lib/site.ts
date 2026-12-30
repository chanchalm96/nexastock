// পাবলিক পাতার (হোম, SEO, sitemap, llms.txt) এক জায়গার তথ্য আর লেখা
export const SITE_URL = "https://nexastock.com";
export const SUPPORT_PHONE = "01719854500";

export type LandingLang = "bn" | "en";

type Copy = {
  title: string;
  metaDescription: string;
  ogLocale: string;
  nav: { features: string; faq: string; login: string; signup: string };
  badge: string;
  h1: string;
  lead: string;
  cta: string;
  ticks: string[];
  offerText: string;
  mock: { title: string; today: string; cards: { label: string; value: string }[]; rows: { name: string; amount: string }[]; note: string };
  shopsTitle: string;
  shops: string[];
  shopsNote: string;
  featuresTitle: string;
  featuresLead: string;
  features: { title: string; text: string }[];
  whyTitle: string;
  why: { title: string; text: string }[];
  stepsTitle: string;
  steps: { title: string; text: string }[];
  digits: string[];
  faqTitle: string;
  faq: { q: string; a: string }[];
  contactTitle: string;
  contactText: string;
  phoneShown: string;
  footer: string;
};

export const landingCopy: Record<LandingLang, Copy> = {
  bn: {
    title: "NexaStock: দোকানের POS, স্টক আর হিসাবের সফটওয়্যার",
    metaDescription:
      "বাংলাদেশের দোকানের জন্য বাংলায় POS ও হিসাবের সফটওয়্যার। বিক্রি, রসিদ, স্টক, বাকির খাতা, কেনা, খরচ আর লাভ-ক্ষতির রিপোর্ট এক জায়গায়। ফোনে, কম্পিউটারে আর নেট ছাড়াও চলে। প্রথম ৩০ দিন ফ্রি।",
    ogLocale: "bn_BD",
    nav: { features: "ফিচার", faq: "প্রশ্ন", login: "লগইন", signup: "ফ্রি শুরু করুন" },
    badge: "বাংলাদেশের দোকানের জন্য বানানো",
    h1: "দোকানের বিক্রি, স্টক আর বাকির হিসাব এক জায়গায়",
    lead: "NexaStock বাংলায় চলা POS আর হিসাবের সফটওয়্যার। বিক্রি করুন, রসিদ দিন, স্টক দেখুন, বাকি তুলুন আর দিনের শেষে লাভ জানুন। ফোনে বা কম্পিউটারে, নেট না থাকলেও।",
    cta: "ফ্রি অ্যাকাউন্ট খুলুন",
    ticks: ["প্রথম ৩০ দিন ফ্রি", "কোনো কার্ড লাগবে না", "OTP ছাড়া লগইন থাকে"],
    offerText: "প্রথম ৩০ দিন ফ্রি। কোনো কার্ড লাগবে না।",
    mock: {
      title: "ড্যাশবোর্ড",
      today: "আজ",
      cards: [
        { label: "আজকের বিক্রি", value: "৳১২,৪৫০" },
        { label: "আজকের লাভ", value: "৳২,১৮০" },
        { label: "পাওনা বাকি", value: "৳৪৭,৪৯০" },
        { label: "হাতে নগদ", value: "৳৮,৯২০" },
      ],
      rows: [
        { name: "বিল #১০২৪", amount: "৳১,৮৫০" },
        { name: "বিল #১০২৩", amount: "৳৬২০" },
      ],
      note: "নমুনা সংখ্যা",
    },
    shopsTitle: "যেকোনো ধরনের দোকানে চলে",
    shops: ["বাইক ও গাড়ির পার্টস", "কাপড় ও ফ্যাশন", "ফার্মেসি", "মুদি ও সুপার শপ", "মোবাইল ও ইলেকট্রনিক্স", "হার্ডওয়্যার ও স্যানিটারি", "সাধারণ দোকান"],
    shopsNote: "দোকানের ধরন বাছলে প্রোডাক্টে দরকারি ঘর নিজে থেকে আসে: পার্টস নম্বর ও বাইক মডেল, সাইজ ও রং, ব্যাচ ও মেয়াদ। সব ঘরে সার্চ করা যায়।",
    featuresTitle: "দোকান চালাতে যা লাগে, সব আছে",
    featuresLead: "খাতা আর ক্যালকুলেটরের কাজ এক অ্যাপে। প্রতিটা টাকার হিসাব মেলে।",
    features: [
      { title: "বিক্রি আর রসিদ", text: "কয়েক চাপে বিক্রি, নগদ বা বাকিতে। থার্মাল, A5 বা A4 রসিদ প্রিন্ট, আর WhatsApp-এ রসিদের লিঙ্ক।" },
      { title: "স্টক আর প্রোডাক্ট", text: "নাম, কোড বা যেকোনো ঘর দিয়ে দ্রুত সার্চ। কম স্টক আর স্টক শেষ হলে সতর্কতা। Excel থেকে প্রোডাক্ট আনা যায়।" },
      { title: "বাকির খাতা", text: "কাস্টমারের পাওনা, সাপ্লায়ারের দেনা, বাকি দেওয়ার তারিখ আর WhatsApp-এ তাগাদা।" },
      { title: "কেনা আর সাপ্লায়ার", text: "মাল কেনা, গড় কেনা দাম নিজে থেকে হিসাব, সাপ্লায়ারকে মাল ফেরত আর অর্ডার।" },
      { title: "খরচ আর ক্যাশ", text: "দোকানের খরচ, বিকাশ, নগদ, ব্যাংক আলাদা হিসাব, আর দিনের শেষে ক্যাশ গোনা।" },
      { title: "লাভ-ক্ষতির রিপোর্ট", text: "দিন, মাস বা যেকোনো সময়ের বিক্রি, লাভ, স্টকের দাম, ব্যালান্স শিটসহ অনেক রিপোর্ট, Excel-এ নামানো যায়।" },
      { title: "কোটেশন, অর্ডার, ফেরত", text: "কাস্টমারকে দামের কোটেশন, সেলস ও পারচেজ অর্ডার, অগ্রিম টাকা আর বিক্রি ফেরত।" },
      { title: "একাধিক ইউজার", text: "মালিক, ম্যানেজার আর কর্মচারী আলাদা লগইনে। কে কী করতে পারবে আপনি ঠিক করবেন, কে কী বদলাল দেখা যায়।" },
      { title: "খাতার ছবি থেকে এন্ট্রি", text: "হাতে লেখা খাতার ছবি তুললে বিক্রি বা কেনার লাইন বসিয়ে দেয়, আপনি দেখে সেভ করেন।" },
    ],
    whyTitle: "কেন NexaStock",
    why: [
      { title: "নেট ছাড়াও বিক্রি", text: "নেট চলে গেলেও বিক্রি লিখুন, নেট ফিরলে নিজে থেকে সেভ হয়।" },
      { title: "ফোন, কম্পিউটার, Android অ্যাপ", text: "ব্রাউজারে বা Android অ্যাপে একই হিসাব।" },
      { title: "WhatsApp-এ রসিদ আর তাগাদা", text: "এক চাপে কাস্টমারকে রসিদ বা বাকির কথা পাঠান।" },
      { title: "রসিদ প্রিন্ট", text: "থার্মাল প্রিন্টার, A5, A4। অ্যাপে Bluetooth প্রিন্টারও চলে।" },
      { title: "বারকোড", text: "ফোনের ক্যামেরা দিয়ে বারকোড পড়ে প্রোডাক্ট খোঁজা।" },
      { title: "বাংলা আর ইংরেজি", text: "পুরো অ্যাপ বাংলায়, চাইলে ইংরেজিতে। লাইট আর ডার্ক মোড।" },
      { title: "মেয়াদের সতর্কতা", text: "যে মালের মেয়াদ শেষ হচ্ছে তা আগে থেকে জানায়।" },
      { title: "সহজে শুরু", text: "অন্য সফটওয়্যারের Excel ফাইল থেকে প্রোডাক্ট আর কাস্টমার আনুন।" },
    ],
    stepsTitle: "৩ ধাপে শুরু",
    steps: [
      { title: "অ্যাকাউন্ট খুলুন", text: "দোকানের নাম, ধরন আর মোবাইল নম্বর দিন। এক মিনিট লাগে।" },
      { title: "প্রোডাক্ট বসান", text: "একটা একটা করে লিখুন বা Excel ফাইল থেকে সব একবারে আনুন।" },
      { title: "বিক্রি শুরু করুন", text: "প্রথম বিক্রি করুন, রসিদ দিন, আর ড্যাশবোর্ডে দিনের হিসাব দেখুন।" },
    ],
    digits: ["১", "২", "৩"],
    faqTitle: "সাধারণ প্রশ্ন",
    faq: [
      { q: "NexaStock কী?", a: "NexaStock বাংলাদেশের দোকানের জন্য বাংলায় চলা POS, স্টক আর হিসাবের সফটওয়্যার। বিক্রি, রসিদ, স্টক, বাকির খাতা, কেনা, খরচ, ক্যাশ আর লাভ-ক্ষতির রিপোর্ট এক জায়গায় রাখে।" },
      { q: "কত টাকা লাগে?", a: "প্রথম ৩০ দিন পুরো ফ্রি, কোনো কার্ড লাগে না। তারপর মাসিক সাবস্ক্রিপশন; দাম জানতে আমাদের ফোন করুন।" },
      { q: "নেট না থাকলে কি চলবে?", a: "হ্যাঁ। নেট না থাকলেও বিক্রি লেখা যায়। ফোনে জমা থাকে, নেট ফিরলে নিজে থেকে সার্ভারে সেভ হয়।" },
      { q: "মোবাইলে চলবে?", a: "হ্যাঁ। ফোনের ব্রাউজারে চলে, হোম স্ক্রিনে রাখা যায়, আর Android অ্যাপও আছে।" },
      { q: "কোন কোন দোকানে ব্যবহার করা যায়?", a: "বাইক পার্টস, কাপড়, ফার্মেসি, মুদি, মোবাইল, হার্ডওয়্যারসহ যেকোনো খুচরা বা পাইকারি দোকানে।" },
      { q: "আগের সফটওয়্যার থেকে হিসাব আনা যাবে?", a: "প্রোডাক্ট আর কাস্টমার-সাপ্লায়ারের তালিকা Excel ফাইল থেকে আনা যায়, আগের বাকিসহ।" },
      { q: "বারবার লগইন বা OTP লাগবে?", a: "না। একবার লগইন করলে নিজে লগআউট না করা পর্যন্ত লগইন থাকে। কোনো OTP লাগে না।" },
      { q: "কর্মচারী কি আলাদা লগইন পাবে?", a: "হ্যাঁ। মালিক, ম্যানেজার আর কর্মচারী আলাদা লগইন পায়। কর্মচারী কেনা দাম দেখবে কিনা মালিক ঠিক করেন।" },
    ],
    contactTitle: "প্রশ্ন আছে? ফোন করুন",
    contactText: "দোকানে কীভাবে চালাবেন, দাম বা যেকোনো বিষয়ে আমরা বাংলায় সাহায্য করি।",
    phoneShown: "০১৭১৯-৮৫৪৫০০",
    footer: "দোকানের হিসাব আর স্টক।",
  },
  en: {
    title: "NexaStock: POS, Inventory and Accounting Software for Shops in Bangladesh",
    metaDescription:
      "NexaStock is POS and accounting software for shops in Bangladesh, in Bangla and English. Sales and receipts, stock, customer dues, purchases, expenses and profit reports in one place. Works on phone, computer and offline. First 30 days free.",
    ogLocale: "en_US",
    nav: { features: "Features", faq: "FAQ", login: "Log in", signup: "Start free" },
    badge: "Made for shops in Bangladesh",
    h1: "Sales, stock and dues for your shop, all in one place",
    lead: "NexaStock is point of sale and accounting software in Bangla and English. Sell, print or WhatsApp receipts, track stock, collect dues and see your profit at the end of the day. On phone or computer, even without internet.",
    cta: "Create a free account",
    ticks: ["First 30 days free", "No card needed", "Stays logged in, no OTP"],
    offerText: "First 30 days free. No card needed.",
    mock: {
      title: "Dashboard",
      today: "Today",
      cards: [
        { label: "Today's sales", value: "Tk 12,450" },
        { label: "Today's profit", value: "Tk 2,180" },
        { label: "Receivable", value: "Tk 47,490" },
        { label: "Cash in hand", value: "Tk 8,920" },
      ],
      rows: [
        { name: "Bill #1024", amount: "Tk 1,850" },
        { name: "Bill #1023", amount: "Tk 620" },
      ],
      note: "Sample numbers",
    },
    shopsTitle: "Works for every kind of shop",
    shops: ["Bike and car parts", "Clothing and fashion", "Pharmacy", "Grocery and super shop", "Mobile and electronics", "Hardware and sanitary", "General store"],
    shopsNote: "Pick your shop type and products get the right extra fields: part number and bike model, size and colour, batch and expiry. Every field is searchable.",
    featuresTitle: "Everything you need to run a shop",
    featuresLead: "Your ledger book and calculator in one app, with every taka accounted for.",
    features: [
      { title: "Sales and receipts", text: "Sell in a few taps, cash or on credit. Print thermal, A5 or A4 receipts, or send a receipt link on WhatsApp." },
      { title: "Stock and products", text: "Fast search by name, code or any field. Low stock and out of stock alerts. Import products from Excel." },
      { title: "Due book", text: "Customer receivables, supplier payables, promised payment dates and WhatsApp reminders." },
      { title: "Purchases and suppliers", text: "Record purchases with automatic average cost, purchase returns and purchase orders." },
      { title: "Expenses and cash", text: "Shop expenses, separate bKash, Nagad and bank balances, and an end of day cash count." },
      { title: "Profit and loss reports", text: "Sales, profit, stock value, balance sheet and many more reports for any period, exportable to Excel." },
      { title: "Quotations, orders, returns", text: "Price quotations, sales and purchase orders with advance payments, and sales returns." },
      { title: "Multiple users", text: "Separate logins for owner, manager and staff. You decide who can do what and see who changed what." },
      { title: "Entries from a notebook photo", text: "Take a photo of a handwritten sales book and NexaStock fills in the lines for you to check and save." },
    ],
    whyTitle: "Why NexaStock",
    why: [
      { title: "Sell without internet", text: "Keep selling when the internet drops; sales save automatically when it returns." },
      { title: "Phone, computer and Android app", text: "The same books in the browser or the Android app." },
      { title: "WhatsApp receipts and reminders", text: "Send a receipt or a due reminder to a customer in one tap." },
      { title: "Receipt printing", text: "Thermal, A5 and A4. The app also prints to Bluetooth printers." },
      { title: "Barcode", text: "Scan barcodes with your phone camera to find products." },
      { title: "Bangla and English", text: "The whole app in Bangla, or English if you prefer. Light and dark mode." },
      { title: "Expiry alerts", text: "Know ahead of time which items are about to expire." },
      { title: "Easy to start", text: "Bring products and customers in from another software's Excel file." },
    ],
    stepsTitle: "Start in 3 steps",
    steps: [
      { title: "Create an account", text: "Enter your shop name, type and mobile number. It takes a minute." },
      { title: "Add products", text: "Type them in one by one or import them all at once from Excel." },
      { title: "Start selling", text: "Make your first sale, give a receipt and see the day's numbers on the dashboard." },
    ],
    digits: ["1", "2", "3"],
    faqTitle: "Frequently asked questions",
    faq: [
      { q: "What is NexaStock?", a: "NexaStock is point of sale, inventory and accounting software for shops in Bangladesh, in Bangla and English. It keeps sales, receipts, stock, customer dues, purchases, expenses, cash and profit reports in one place." },
      { q: "How much does it cost?", a: "The first 30 days are completely free and no card is needed. After that it is a monthly subscription; call us for the current price." },
      { q: "Does it work without internet?", a: "Yes. You can record sales offline. They are kept on the phone and saved to the server automatically when the internet is back." },
      { q: "Does it work on mobile?", a: "Yes. It runs in the phone browser, can be added to the home screen, and there is an Android app." },
      { q: "Which shops can use it?", a: "Any retail or wholesale shop, including bike parts, clothing, pharmacy, grocery, mobile and hardware shops." },
      { q: "Can I bring data from my old software?", a: "Yes, product lists and customer and supplier lists, with opening dues, can be imported from Excel files." },
      { q: "Do I need to log in again or enter an OTP?", a: "No. Once you log in you stay logged in until you log out yourself. There is no OTP." },
      { q: "Can staff have their own login?", a: "Yes. Owner, manager and staff each get their own login, and the owner decides whether staff can see purchase prices." },
    ],
    contactTitle: "Questions? Give us a call",
    contactText: "We help in Bangla with setup, pricing or anything else about running NexaStock in your shop.",
    phoneShown: "+880 1719-854500",
    footer: "Shop accounts and stock.",
  },
};
