// Android অ্যাপের এখনকার ভার্সন আর নামানোর ঠিকানা: এক জায়গায়, যাতে ড্যাশবোর্ড, মেনু আর পাবলিক হোম পাতা একই ফাইল দেয়।
// নতুন APK `public/download/nexastock.apk`-এ বসালে শুধু এখানে ভার্সন বদলাও (?v= বদলালে ফোন পুরোনো ফাইল ক্যাশ থেকে দেয় না)।
export const APP_VERSION = "0.5.3";
export const APP_APK_URL = `/download/nexastock.apk?v=${APP_VERSION}`;
export const APP_SIZE_MB = 20;
export const APP_MIN_ANDROID = "7";
