// পাবলিক পাতার (হোম, SEO, sitemap, llms.txt) এক জায়গার তথ্য আর লেখা
export const SITE_URL = "https://nexastock.com";
export const SUPPORT_PHONE = "01719854500";

export type LandingLang = "bn" | "en";

type Item = { title: string; text: string };
type Row = { name: string; value: string; note?: string };

export type Copy = {
  title: string;
  metaDescription: string;
  ogLocale: string;
  nav: { features: string; why: string; faq: string; login: string; signup: string };
  hero: { badge: string; h1a: string; h1b: string; lead: string; cta: string; cta2: string; ticks: string[] };
  ui: {
    shop: string;
    dashboard: string;
    todaySales: string; todaySalesV: string;
    todayProfit: string; todayProfitV: string;
    receivable: string; receivableV: string;
    cash: string; cashV: string;
    newSale: string;
    billNo: string; billItems: Row[]; total: string; totalV: string; paid: string; paidV: string; due: string; dueV: string;
    sendWa: string;
    offlineSaved: string;
    synced: string;
    dueList: string; dueRows: Row[]; remind: string; waMsg: string;
    search: string; searchHint: string; products: Row[]; lowStock: string; inStock: string;
    reportsTitle: string; profitLabel: string; profitV: string; reports: string[];
    purchaseRows: Row[]; avgCost: string;
    roles: Row[]; canSeeCost: string;
    notebook: string; notebookLines: string[]; matched: string;
    sample: string;
  };
  trust: Item[];
  shopsTitle: string;
  shops: string[];
  shopsNote: string;
  featuresKicker: string;
  featuresTitle: string;
  featuresLead: string;
  features: Item[];
  uniqueKicker: string;
  uniqueTitle: string;
  uniqueLead: string;
  unique: Item[];
  offline: { kicker: string; title: string; text: string; bullets: string[] };
  dues: { kicker: string; title: string; text: string; bullets: string[] };
  print: { kicker: string; title: string; text: string; bullets: string[] };
  switchBlock: { kicker: string; title: string; text: string; bullets: string[] };
  stepsTitle: string;
  stepsLead: string;
  steps: Item[];
  digits: string[];
  devicesTitle: string;
  devicesLead: string;
  devices: Item[];
  offerText: string;
  faqTitle: string;
  faq: { q: string; a: string }[];
  finalTitle: string;
  finalText: string;
  contactTitle: string;
  contactText: string;
  phoneShown: string;
  footer: string;
  footerAbout: string;
  mobileCta: string;
  app: {
    nav: string;
    heroLink: string;
    howTo: string;
    kicker: string;
    title: string;
    text: string;
    bullets: string[];
    button: string;
    meta: (version: string, mb: number, android: string) => string;
    stepsTitle: string;
    steps: string[];
    note: string;
    deviceLink: string;
  };
};

// বাংলা পাতায় সংখ্যা সবসময় বাংলা অঙ্কে (কুকির ভাষা দেখে না)
const bnNum = (x: string | number) => String(x).replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[+d]);

export const landingCopy: Record<LandingLang, Copy> = {
  bn: {
    title: "NexaStock: দোকানের POS, স্টক আর হিসাবের সফটওয়্যার",
    metaDescription:
      "বাংলাদেশের দোকানের জন্য বাংলায় POS ও হিসাবের সফটওয়্যার। বিক্রি, রসিদ, স্টক, বাকির খাতা, কেনা, খরচ আর লাভ-ক্ষতির রিপোর্ট এক জায়গায়। ফোনে, কম্পিউটারে আর নেট ছাড়াও চলে। প্রথম ৩০ দিন ফ্রি।",
    ogLocale: "bn_BD",
    nav: { features: "ফিচার", why: "কেন NexaStock", faq: "প্রশ্ন", login: "লগইন", signup: "ফ্রি শুরু করুন" },
    hero: {
      badge: "নেট ছাড়াও চলে · ফোন আর কম্পিউটারে",
      h1a: "বিক্রি, স্টক আর বাকির হিসাব",
      h1b: "এক অ্যাপে, পুরোটা বাংলায়",
      lead: "খাতা-কলমের ঝামেলা শেষ। বিক্রি করুন, রসিদ দিন, স্টক দেখুন, বাকি তুলুন। দিনের শেষে লাভ কত হলো NexaStock নিজেই হিসাব করে রাখে।",
      cta: "ফ্রি অ্যাকাউন্ট খুলুন",
      cta2: "লগইন",
      ticks: ["প্রথম ৩০ দিন ফ্রি", "কোনো কার্ড লাগবে না", "OTP ছাড়া লগইন থাকে"],
    },
    ui: {
      shop: "আপনার দোকান",
      dashboard: "আজকের হিসাব",
      todaySales: "আজকের বিক্রি", todaySalesV: "৳১২,৪৫০",
      todayProfit: "আজকের লাভ", todayProfitV: "৳২,১৮০",
      receivable: "পাওনা বাকি", receivableV: "৳৪৭,৪৯০",
      cash: "হাতে নগদ", cashV: "৳৮,৯২০",
      newSale: "+ নতুন বিক্রি",
      billNo: "বিল #১০২৪",
      billItems: [
        { name: "Brake Shoe Pulsar", value: "৳৪৫০", note: "২" },
        { name: "Engine Oil 1L", value: "৳৬৮০", note: "১" },
        { name: "Spark Plug", value: "৳১৮০", note: "৪" },
      ],
      total: "সর্বমোট", totalV: "৳১,৮৫০", paid: "জমা", paidV: "৳১,৫০০", due: "বাকি", dueV: "৳৩৫০",
      sendWa: "WhatsApp-এ রসিদ পাঠান",
      offlineSaved: "নেট নেই, বিক্রি জমা আছে",
      synced: "নেট ফিরেছে, সেভ হয়েছে",
      dueList: "বাকির খাতা",
      dueRows: [
        { name: "রহিম অটোস", value: "৳১২,৫০০" },
        { name: "করিম মেকানিক", value: "৳৪,২০০" },
        { name: "জামাল স্টোর", value: "৳১,৭৫০" },
      ],
      remind: "তাগাদা",
      waMsg: "আসসালামু আলাইকুম, আপনার বাকি ৳১২,৫০০। সময়মতো দিলে উপকার হয়।",
      search: "ব্রেক সু",
      searchHint: "বাংলায় লিখলেও ইংরেজি নামের মাল খুঁজে পায়",
      products: [
        { name: "Brake Shoe Pulsar 150", value: "২৪", note: "পার্টস নং 36531" },
        { name: "Brake Shoe FZS V3", value: "৩", note: "পার্টস নং B3-F530" },
        { name: "Brake Shoe Discover", value: "০", note: "পার্টস নং DS-2210" },
      ],
      lowStock: "কম স্টক", inStock: "স্টক",
      reportsTitle: "রিপোর্ট", profitLabel: "এই মাসের লাভ", profitV: "৳৬৪,৮০০",
      reports: ["লাভ-ক্ষতি", "দিনের হিসাব", "ব্যালান্স শিট", "প্রোডাক্ট অনুযায়ী লাভ", "স্টকের দাম", "কী কিনতে হবে"],
      purchaseRows: [
        { name: "Clutch Plate FZS", value: "৳৩২০", note: "১০" },
        { name: "Chain Kit Pulsar", value: "৳১,১৫০", note: "৫" },
      ],
      avgCost: "গড় কেনা দাম নিজে হিসাব",
      roles: [
        { name: "মালিক", value: "সব কিছু" },
        { name: "ম্যানেজার", value: "বিক্রি, কেনা, রিপোর্ট" },
        { name: "কর্মচারী", value: "শুধু বিক্রি" },
      ],
      canSeeCost: "কর্মচারী কেনা দাম দেখবে কিনা আপনি ঠিক করবেন",
      notebook: "খাতার ছবি",
      notebookLines: ["V3 ব্রেক সু ২টা  ৯০০", "〃 ক্লাচ প্লেট  ৩২০", "মবিল ১ লি.  ৬৮০"],
      matched: "৩টা লাইন মিলেছে",
      sample: "নমুনা",
    },
    trust: [
      { title: "বাংলাদেশে তৈরি", text: "এ দেশের দোকানের কাজের ধরন দেখে বানানো, সহজ বাংলায়।" },
      { title: "হিসাব হারায় না", text: "সব হিসাব অনলাইনে থাকে, ফোন হারালেও হিসাব থাকে।" },
      { title: "হিসাবের জ্ঞান লাগে না", text: "খাতায় যেভাবে লেখেন সেভাবেই, বাকিটা অ্যাপ হিসাব করে।" },
      { title: "ফোনে সাহায্য", text: "শুরু করতে বা কোনো সমস্যায় আমরা বাংলায় সাহায্য করি।" },
    ],
    shopsTitle: "আপনার দোকানের জন্যই বানানো",
    shops: ["বাইক ও গাড়ির পার্টস", "কাপড় ও ফ্যাশন", "ফার্মেসি", "মুদি ও সুপার শপ", "মোবাইল ও ইলেকট্রনিক্স", "হার্ডওয়্যার ও স্যানিটারি", "সাধারণ দোকান"],
    shopsNote: "দোকানের ধরন বাছলে প্রোডাক্টে দরকারি ঘর নিজে থেকে আসে: পার্টস নম্বর ও বাইক মডেল, সাইজ ও রং, ব্যাচ ও মেয়াদ। সব ঘর দিয়ে সার্চ করা যায়।",
    featuresKicker: "ফিচার",
    featuresTitle: "দোকান চালাতে যা লাগে, সব এক জায়গায়",
    featuresLead: "খাতা আর ক্যালকুলেটরের কাজ এক অ্যাপে। প্রতিটা টাকার হিসাব মেলে।",
    features: [
      { title: "বিক্রি আর রসিদ", text: "কয়েক চাপে বিক্রি, নগদ বা বাকিতে। ছাড়, পাইকারি দাম আর লাভ সাথে সাথে দেখায়।" },
      { title: "স্টক আর প্রোডাক্ট", text: "নাম, কোড, পার্টস নম্বর বা মডেল দিয়ে সার্চ। কম স্টক আর মেয়াদের সতর্কতা।" },
      { title: "বাকির খাতা", text: "কে কত দেবে, কে কত পাবে, কবে দেবে বলেছে। WhatsApp-এ এক চাপে তাগাদা।" },
      { title: "লাভ-ক্ষতির রিপোর্ট", text: "দিন, মাস বা যেকোনো সময়ের বিক্রি, লাভ, ব্যালান্স শিটসহ অনেক রিপোর্ট, Excel-এ নামানো যায়।" },
      { title: "কেনা আর সাপ্লায়ার", text: "মাল কেনা, গড় কেনা দাম নিজে থেকে হিসাব, সাপ্লায়ারকে মাল ফেরত আর অর্ডার।" },
      { title: "একাধিক ইউজার", text: "মালিক, ম্যানেজার আর কর্মচারী আলাদা লগইনে। কে কী বদলাল সব দেখা যায়।" },
    ],
    uniqueKicker: "কেন NexaStock",
    uniqueTitle: "যা কাজে লাগে, তা আগে থেকেই আছে",
    uniqueLead: "দোকানদারদের রোজকার ঝামেলা দেখে এই সুবিধাগুলো বানানো।",
    unique: [
      { title: "বাংলায় লিখে খুঁজুন", text: "\"ব্রেক সু\" লিখলেই Brake Shoe খুঁজে পায়। বানান ভুল হলেও কাছাকাছি মাল দেখায়।" },
      { title: "খাতার ছবি থেকে এন্ট্রি", text: "হাতে লেখা খাতার ছবি তুললে বিক্রি বা কেনার লাইন বসিয়ে দেয়, আপনি দেখে সেভ করেন।" },
      { title: "একবার লগইন, বারবার না", text: "নিজে লগআউট না করা পর্যন্ত লগইন থাকে। OTP আসার অপেক্ষা নেই।" },
      { title: "WhatsApp-এ রসিদ, খরচ ছাড়া", text: "রসিদ আর তাগাদা যায় আপনার নিজের WhatsApp থেকে, SMS কেনা লাগে না।" },
      { title: "কেনা দামের নিচে বিক্রি আটকায়", text: "ভুল করে কেনা দামের চেয়ে কমে বিক্রি হতে গেলে আটকায়। মালিক চাইলে এই নিয়ম বন্ধ রাখতে পারেন।" },
      { title: "দিনের শেষে ক্যাশ মেলানো", text: "হাতের টাকা গুনে লিখুন, হিসাবের সাথে কত কম-বেশি সাথে সাথে দেখায়।" },
    ],
    offline: {
      kicker: "নেট ছাড়াও চলে",
      title: "নেট চলে গেলেও বিক্রি থামে না",
      text: "দোকানে নেট আসা-যাওয়া করে। NexaStock নেট না থাকলেও বিক্রি লিখে রাখে, নেট ফিরলে নিজে থেকে সেভ করে। একই বিক্রি দুইবার হয় না।",
      bullets: ["নেট ছাড়া বিক্রি জমা থাকে", "নেট ফিরলে নিজে সেভ", "প্রোডাক্ট সার্চ নেট ছাড়াও চলে"],
    },
    dues: {
      kicker: "বাকি আদায়",
      title: "বাকির টাকা সময়মতো তুলুন",
      text: "কার কাছে কত বাকি, কবে দেবে বলেছে, সব এক পাতায়। বাকি দেওয়ার দিন এলে মনে করিয়ে দেয়, আর WhatsApp-এ তাগাদা যায় এক চাপে।",
      bullets: ["প্রতিটা কাস্টমারের পুরো খাতা", "বাকি দেওয়ার তারিখ মনে করায়", "খাতার হিসাবের লিঙ্ক কাস্টমারকে পাঠান"],
    },
    print: {
      kicker: "রসিদ",
      title: "যে প্রিন্টার আছে, তাতেই রসিদ",
      text: "থার্মাল ৫৮/৮০ মিমি, A5 বা A4। রসিদে আপনার লোগো, শর্ত আর বিকাশ/নগদ QR থাকে। Android অ্যাপ থেকে Bluetooth প্রিন্টারেও প্রিন্ট হয়।",
      bullets: ["থার্মাল, A5, A4", "লোগো আর বিকাশ/নগদ QR", "WhatsApp-এ রসিদের লিঙ্ক"],
    },
    switchBlock: {
      kicker: "সহজে চলে আসুন",
      title: "আগের সফটওয়্যার থেকে কয়েক মিনিটে",
      text: "অন্য সফটওয়্যারের Excel ফাইল দিলেই কলাম চিনে নেয়। প্রোডাক্ট, কাস্টমার আর সাপ্লায়ার আগের বাকিসহ চলে আসে, ঢোকানোর আগে দেখে নিতে পারবেন।",
      bullets: ["Excel আর CSV দুটোই চলে", "আগের বাকিসহ কাস্টমার-সাপ্লায়ার", "ঢোকানোর আগে দেখে নেওয়া"],
    },
    stepsTitle: "৩ ধাপে শুরু",
    stepsLead: "কোনো ট্রেনিং লাগে না। আজই দোকানের হিসাব ডিজিটাল করুন।",
    steps: [
      { title: "অ্যাকাউন্ট খুলুন", text: "দোকানের নাম, ধরন আর মোবাইল নম্বর দিন। এক মিনিট লাগে।" },
      { title: "প্রোডাক্ট বসান", text: "একটা একটা করে লিখুন বা Excel ফাইল থেকে সব একবারে আনুন।" },
      { title: "বিক্রি শুরু করুন", text: "প্রথম বিক্রি করুন, রসিদ দিন, আর ড্যাশবোর্ডে দিনের হিসাব দেখুন।" },
    ],
    digits: ["১", "২", "৩", "৪"],
    devicesTitle: "যেখানে খুশি, সেখান থেকে",
    devicesLead: "দোকানে ফোনে বিক্রি করুন, বাসায় কম্পিউটারে রিপোর্ট দেখুন। সব জায়গায় একই হিসাব।",
    devices: [
      { title: "ফোনের ব্রাউজার", text: "কোনো অ্যাপ নামানো ছাড়াই চলে, হোম স্ক্রিনে রাখা যায়।" },
      { title: "কম্পিউটার", text: "বড় পর্দায় বিক্রি, রিপোর্ট আর Excel, যেকোনো ব্রাউজারে।" },
      { title: "Android অ্যাপ", text: "অ্যাপ লক আর Bluetooth প্রিন্টারসহ, একই অ্যাকাউন্টে।" },
    ],
    offerText: "প্রথম ৩০ দিন ফ্রি। কোনো কার্ড লাগবে না।",
    faqTitle: "সাধারণ প্রশ্ন",
    faq: [
      { q: "NexaStock কী?", a: "NexaStock বাংলাদেশের দোকানের জন্য বাংলায় চলা POS, স্টক আর হিসাবের সফটওয়্যার। বিক্রি, রসিদ, স্টক, বাকির খাতা, কেনা, খরচ, ক্যাশ আর লাভ-ক্ষতির রিপোর্ট এক জায়গায় রাখে।" },
      { q: "কত টাকা লাগে?", a: "প্রথম ৩০ দিন পুরো ফ্রি, কোনো কার্ড লাগে না। তারপর মাসিক সাবস্ক্রিপশন; দাম জানতে আমাদের ফোন করুন।" },
      { q: "হিসাবের জ্ঞান না থাকলে চালাতে পারব?", a: "পারবেন। খাতায় যেভাবে বিক্রি আর বাকি লেখেন সেভাবেই লিখবেন। লাভ, স্টক আর রিপোর্ট অ্যাপ নিজে হিসাব করে।" },
      { q: "নেট না থাকলে কি চলবে?", a: "হ্যাঁ। নেট না থাকলেও বিক্রি লেখা যায়। ফোনে জমা থাকে, নেট ফিরলে নিজে থেকে সার্ভারে সেভ হয়।" },
      { q: "মোবাইলে চলবে?", a: "হ্যাঁ। ফোনের ব্রাউজারে চলে, হোম স্ক্রিনে রাখা যায়। Android ফোনের জন্য অ্যাপও আছে, এই পাতার \"Android অ্যাপ\" অংশ থেকে নামানো যায়।" },
      { q: "আমার হিসাব কি নিরাপদ থাকবে?", a: "প্রতিটা দোকানের হিসাব আলাদা থাকে, শুধু আপনার দোকানের লোকেরাই দেখতে পারে। হিসাব অনলাইনে থাকে, তাই ফোন হারালেও হারায় না।" },
      { q: "কোন কোন দোকানে ব্যবহার করা যায়?", a: "বাইক পার্টস, কাপড়, ফার্মেসি, মুদি, মোবাইল, হার্ডওয়্যারসহ যেকোনো খুচরা বা পাইকারি দোকানে।" },
      { q: "আগের সফটওয়্যার থেকে হিসাব আনা যাবে?", a: "প্রোডাক্ট আর কাস্টমার-সাপ্লায়ারের তালিকা Excel ফাইল থেকে আনা যায়, আগের বাকিসহ।" },
      { q: "বারবার লগইন বা OTP লাগবে?", a: "না। একবার লগইন করলে নিজে লগআউট না করা পর্যন্ত লগইন থাকে। কোনো OTP লাগে না।" },
      { q: "কর্মচারী কি আলাদা লগইন পাবে?", a: "হ্যাঁ। মালিক, ম্যানেজার আর কর্মচারী আলাদা লগইন পায়। কর্মচারী কেনা দাম দেখবে কিনা মালিক ঠিক করেন।" },
    ],
    finalTitle: "আজই দোকানের হিসাব সহজ করুন",
    finalText: "৩০ দিন ফ্রি ব্যবহার করে দেখুন। ভালো না লাগলে কোনো টাকা লাগবে না।",
    contactTitle: "প্রশ্ন আছে? ফোন করুন",
    contactText: "শুরু করা, দাম বা যেকোনো বিষয়ে আমরা বাংলায় সাহায্য করি।",
    phoneShown: "০১৭১৯-৮৫৪৫০০",
    footer: "দোকানের হিসাব আর স্টক।",
    footerAbout: "বাংলাদেশের দোকানের জন্য বাংলায় POS, স্টক আর হিসাবের সফটওয়্যার।",
    mobileCta: "৩০ দিন ফ্রি শুরু করুন",
    app: {
      nav: "অ্যাপ",
      heroLink: "Android অ্যাপ নামান",
      howTo: "কীভাবে বসাবেন",
      kicker: "Android অ্যাপ",
      title: "দোকানের ফোনে NexaStock অ্যাপ",
      text: "ফোন থেকে বিক্রি করতে অ্যাপটা নামিয়ে নিন। ওয়েবসাইটের একই অ্যাকাউন্ট আর একই হিসাব, যেখানেই লিখুন সব জায়গায় দেখা যায়।",
      bullets: ["নেট ছাড়াও বিক্রি, নেট এলে নিজে সেভ", "একবার লগইন, অ্যাপ লক দিয়ে সুরক্ষিত", "Bluetooth থার্মাল প্রিন্টারে রসিদ"],
      button: "অ্যাপ নামান",
      meta: (v, mb, a) => `ভার্সন ${bnNum(v)} · প্রায় ${bnNum(mb)} MB · Android ${bnNum(a)} বা নতুন`,
      stepsTitle: "কীভাবে বসাবেন",
      steps: [
        "\"অ্যাপ নামান\" চাপুন, nexastock.apk ফাইলটা ফোনে নামবে।",
        "নামা শেষ হলে ফাইলটা খুলুন।",
        "ফোন অনুমতি চাইলে সেটিংসে গিয়ে এই জায়গা থেকে অ্যাপ বসানোর অনুমতি চালু করুন, তারপর Install চাপুন।",
        "অ্যাপ খুলে ওয়েবসাইটের মোবাইল নম্বর আর পাসওয়ার্ড দিয়ে লগইন করুন।",
      ],
      note: "অ্যাপটা এখনো Play Store-এ নেই, তাই ফোন সতর্কবার্তা দেখাতে পারে। ফাইলটা শুধু nexastock.com থেকে নামান। নতুন ভার্সন এলে একইভাবে নামিয়ে বসালে আগের অ্যাপের ওপরেই বসে। iPhone আর কম্পিউটারে অ্যাপ লাগে না, ব্রাউজারেই চলে।",
      deviceLink: "অ্যাপ নামান",
    },
  },
  en: {
    title: "NexaStock: POS, Inventory and Accounting Software for Shops in Bangladesh",
    metaDescription:
      "NexaStock is POS and accounting software for shops in Bangladesh, in Bangla and English. Sales and receipts, stock, customer dues, purchases, expenses and profit reports in one place. Works on phone, computer and offline. First 30 days free.",
    ogLocale: "en_US",
    nav: { features: "Features", why: "Why NexaStock", faq: "FAQ", login: "Log in", signup: "Start free" },
    hero: {
      badge: "Works offline · Phone and computer",
      h1a: "Sales, stock and dues",
      h1b: "in one app for your shop",
      lead: "Put the ledger book away. Sell, give receipts, track stock and collect dues. NexaStock works out the day's profit for you, in Bangla or English.",
      cta: "Create a free account",
      cta2: "Log in",
      ticks: ["First 30 days free", "No card needed", "Stays logged in, no OTP"],
    },
    ui: {
      shop: "Your shop",
      dashboard: "Today",
      todaySales: "Today's sales", todaySalesV: "Tk 12,450",
      todayProfit: "Today's profit", todayProfitV: "Tk 2,180",
      receivable: "Receivable", receivableV: "Tk 47,490",
      cash: "Cash in hand", cashV: "Tk 8,920",
      newSale: "+ New sale",
      billNo: "Bill #1024",
      billItems: [
        { name: "Brake Shoe Pulsar", value: "Tk 450", note: "2" },
        { name: "Engine Oil 1L", value: "Tk 680", note: "1" },
        { name: "Spark Plug", value: "Tk 180", note: "4" },
      ],
      total: "Total", totalV: "Tk 1,850", paid: "Paid", paidV: "Tk 1,500", due: "Due", dueV: "Tk 350",
      sendWa: "Send receipt on WhatsApp",
      offlineSaved: "No internet, sale kept",
      synced: "Back online, saved",
      dueList: "Due book",
      dueRows: [
        { name: "Rahim Autos", value: "Tk 12,500" },
        { name: "Karim Mechanic", value: "Tk 4,200" },
        { name: "Jamal Store", value: "Tk 1,750" },
      ],
      remind: "Remind",
      waMsg: "Assalamu alaikum, your due is Tk 12,500. Paying on time would really help.",
      search: "brek shoo",
      searchHint: "Finds the right item even with spelling mistakes",
      products: [
        { name: "Brake Shoe Pulsar 150", value: "24", note: "Part no 36531" },
        { name: "Brake Shoe FZS V3", value: "3", note: "Part no B3-F530" },
        { name: "Brake Shoe Discover", value: "0", note: "Part no DS-2210" },
      ],
      lowStock: "Low stock", inStock: "Stock",
      reportsTitle: "Reports", profitLabel: "Profit this month", profitV: "Tk 64,800",
      reports: ["Profit and loss", "Day book", "Balance sheet", "Profit by product", "Stock value", "What to reorder"],
      purchaseRows: [
        { name: "Clutch Plate FZS", value: "Tk 320", note: "10" },
        { name: "Chain Kit Pulsar", value: "Tk 1,150", note: "5" },
      ],
      avgCost: "Average cost worked out for you",
      roles: [
        { name: "Owner", value: "Everything" },
        { name: "Manager", value: "Sales, purchases, reports" },
        { name: "Staff", value: "Sales only" },
      ],
      canSeeCost: "You decide whether staff can see purchase prices",
      notebook: "Notebook photo",
      notebookLines: ["V3 brake shoe x2  900", "〃 clutch plate  320", "Mobil 1L  680"],
      matched: "3 lines matched",
      sample: "Sample",
    },
    trust: [
      { title: "Made in Bangladesh", text: "Built around how shops here actually work, in plain Bangla." },
      { title: "Your books are never lost", text: "Everything is kept online, so a lost phone doesn't mean lost accounts." },
      { title: "No accounting knowledge needed", text: "Write it the way you write in your ledger; the app does the maths." },
      { title: "Help on the phone", text: "We help you get started and sort out problems, in Bangla." },
    ],
    shopsTitle: "Built for shops like yours",
    shops: ["Bike and car parts", "Clothing and fashion", "Pharmacy", "Grocery and super shop", "Mobile and electronics", "Hardware and sanitary", "General store"],
    shopsNote: "Pick your shop type and products get the right extra fields: part number and bike model, size and colour, batch and expiry. Every field is searchable.",
    featuresKicker: "Features",
    featuresTitle: "Everything a shop needs, in one place",
    featuresLead: "Your ledger book and calculator in one app, with every taka accounted for.",
    features: [
      { title: "Sales and receipts", text: "Sell in a few taps, cash or on credit. Discounts, wholesale prices and profit shown as you go." },
      { title: "Stock and products", text: "Search by name, code, part number or model. Low stock and expiry alerts." },
      { title: "Due book", text: "Who owes you, who you owe, and when they promised to pay. WhatsApp reminders in one tap." },
      { title: "Profit and loss reports", text: "Sales, profit, balance sheet and many more reports for any period, exportable to Excel." },
      { title: "Purchases and suppliers", text: "Record purchases with automatic average cost, purchase returns and purchase orders." },
      { title: "Multiple users", text: "Separate logins for owner, manager and staff, with a log of who changed what." },
    ],
    uniqueKicker: "Why NexaStock",
    uniqueTitle: "The things that matter are already there",
    uniqueLead: "Built from the everyday problems shopkeepers told us about.",
    unique: [
      { title: "Search in Bangla", text: "Type \"ব্রেক সু\" and it finds Brake Shoe. Spelling mistakes still find the closest item." },
      { title: "Entries from a notebook photo", text: "Take a photo of a handwritten book and NexaStock fills in the sale or purchase lines for you to check." },
      { title: "Log in once", text: "You stay logged in until you log out yourself. No waiting for an OTP." },
      { title: "WhatsApp receipts at no cost", text: "Receipts and reminders go from your own WhatsApp, so there's no SMS credit to buy." },
      { title: "Stops selling below cost", text: "Blocks a sale priced under purchase cost by mistake. The owner can switch this rule off." },
      { title: "End of day cash count", text: "Count the cash in the drawer and see straight away how far it is from the books." },
    ],
    offline: {
      kicker: "Works offline",
      title: "Selling doesn't stop when the internet does",
      text: "Shop internet comes and goes. NexaStock keeps recording sales without it and saves them by itself when the connection is back. The same sale is never saved twice.",
      bullets: ["Sales kept while offline", "Saved automatically when back online", "Product search works offline"],
    },
    dues: {
      kicker: "Collect dues",
      title: "Get your dues back on time",
      text: "Who owes how much and when they promised to pay, all on one page. NexaStock reminds you on the day, and a WhatsApp reminder goes in one tap.",
      bullets: ["Full ledger for every customer", "Reminders on the promised date", "Send customers a link to their statement"],
    },
    print: {
      kicker: "Receipts",
      title: "Print on the printer you already have",
      text: "Thermal 58/80 mm, A5 or A4. Receipts carry your logo, terms and bKash/Nagad QR code. The Android app also prints to Bluetooth printers.",
      bullets: ["Thermal, A5 and A4", "Logo and bKash/Nagad QR", "Receipt link on WhatsApp"],
    },
    switchBlock: {
      kicker: "Easy to switch",
      title: "Move from your old software in minutes",
      text: "Give it another software's Excel file and it recognises the columns. Products, customers and suppliers come across with opening dues, and you check everything before it goes in.",
      bullets: ["Excel and CSV", "Customers and suppliers with opening dues", "Preview before importing"],
    },
    stepsTitle: "Start in 3 steps",
    stepsLead: "No training needed. Make your shop's books digital today.",
    steps: [
      { title: "Create an account", text: "Enter your shop name, type and mobile number. It takes a minute." },
      { title: "Add products", text: "Type them in one by one or import them all at once from Excel." },
      { title: "Start selling", text: "Make your first sale, give a receipt and see the day's numbers on the dashboard." },
    ],
    digits: ["1", "2", "3", "4"],
    devicesTitle: "From wherever you are",
    devicesLead: "Sell on your phone at the shop and check reports on the computer at home. The same books everywhere.",
    devices: [
      { title: "Phone browser", text: "Runs without installing anything and can be added to the home screen." },
      { title: "Computer", text: "Sales, reports and Excel on a big screen, in any browser." },
      { title: "Android app", text: "With app lock and Bluetooth printing, on the same account." },
    ],
    offerText: "First 30 days free. No card needed.",
    faqTitle: "Frequently asked questions",
    faq: [
      { q: "What is NexaStock?", a: "NexaStock is point of sale, inventory and accounting software for shops in Bangladesh, in Bangla and English. It keeps sales, receipts, stock, customer dues, purchases, expenses, cash and profit reports in one place." },
      { q: "How much does it cost?", a: "The first 30 days are completely free and no card is needed. After that it is a monthly subscription; call us for the current price." },
      { q: "Can I use it without accounting knowledge?", a: "Yes. Record sales and dues the way you would in your ledger. Profit, stock and reports are worked out by the app." },
      { q: "Does it work without internet?", a: "Yes. You can record sales offline. They are kept on the phone and saved to the server automatically when the internet is back." },
      { q: "Does it work on mobile?", a: "Yes. It runs in the phone browser and can be added to the home screen. There is also an Android app, which you can download from the \"Android app\" section on this page." },
      { q: "Are my accounts safe?", a: "Each shop's books are kept separate and only your shop's own users can see them. Everything is kept online, so a lost phone doesn't mean lost accounts." },
      { q: "Which shops can use it?", a: "Any retail or wholesale shop, including bike parts, clothing, pharmacy, grocery, mobile and hardware shops." },
      { q: "Can I bring data from my old software?", a: "Yes, product lists and customer and supplier lists, with opening dues, can be imported from Excel files." },
      { q: "Do I need to log in again or enter an OTP?", a: "No. Once you log in you stay logged in until you log out yourself. There is no OTP." },
      { q: "Can staff have their own login?", a: "Yes. Owner, manager and staff each get their own login, and the owner decides whether staff can see purchase prices." },
    ],
    finalTitle: "Make your shop's books simple, starting today",
    finalText: "Try it free for 30 days. If it isn't for you, you pay nothing.",
    contactTitle: "Questions? Give us a call",
    contactText: "We help in Bangla with getting started, pricing or anything else.",
    phoneShown: "+880 1719-854500",
    footer: "Shop accounts and stock.",
    footerAbout: "POS, inventory and accounting software for shops in Bangladesh, in Bangla and English.",
    mobileCta: "Start free for 30 days",
    app: {
      nav: "App",
      heroLink: "Download the Android app",
      howTo: "How to install",
      kicker: "Android app",
      title: "The NexaStock app for your shop phone",
      text: "Download the app to sell from your phone. It uses the same account and the same books as the website, so whatever you enter shows up everywhere.",
      bullets: ["Sell offline, saved automatically when back online", "Log in once, protected with app lock", "Receipts on Bluetooth thermal printers"],
      button: "Download app",
      meta: (v, mb, a) => `Version ${v} · about ${mb} MB · Android ${a} or newer`,
      stepsTitle: "How to install",
      steps: [
        "Tap \"Download app\" and the file nexastock.apk downloads to your phone.",
        "When the download finishes, open the file.",
        "If your phone asks, allow installing apps from this source in Settings, then tap Install.",
        "Open the app and log in with the same mobile number and password as the website.",
      ],
      note: "The app isn't on the Play Store yet, so your phone may show a warning. Only download the file from nexastock.com. When a new version comes out, download it the same way and it installs over the old app. iPhones and computers don't need the app; NexaStock runs in the browser.",
      deviceLink: "Download app",
    },
  },
};
