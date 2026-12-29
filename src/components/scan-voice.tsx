"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, ScanLine, X } from "lucide-react";
import { curLang, t } from "@/lib/i18n";

// ফোনের ক্যামেরায় বারকোড পড়া (Chrome-এর নিজস্ব BarcodeDetector, আলাদা লাইব্রেরি বা খরচ লাগে না)
// আর বলে খোঁজা (ব্রাউজারের ভয়েস টাইপিং, বাংলা বা ইংরেজি)। যে ফোন/ব্রাউজারে নেই সেখানে বোতাম দেখায় না।

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };
type DetectorCtor = { new (o?: { formats?: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> };

export function ScanButton({ onCode, className = "" }: { onCode: (code: string) => void; className?: string }) {
  const [ok, setOk] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const D = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
    setOk(!!D && !!navigator.mediaDevices?.getUserMedia);
  }, []);
  if (!ok) return null;
  return (
    <>
      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setOpen(true)} className={`grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 ${className}`} title={t("ক্যামেরায় বারকোড পড়ুন")} aria-label={t("ক্যামেরায় বারকোড পড়ুন")}>
        <ScanLine className="h-5 w-5" />
      </button>
      {open && <ScanModal onClose={() => setOpen(false)} onCode={(c) => { setOpen(false); onCode(c); }} />}
    </>
  );
}

function ScanModal({ onClose, onCode }: { onClose: () => void; onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let stream: MediaStream | null = null;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    (async () => {
      try {
        const D = (window as unknown as { BarcodeDetector: DetectorCtor }).BarcodeDetector;
        const formats = (await D.getSupportedFormats?.()) ?? undefined;
        const det = new D(formats ? { formats } : undefined);
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (stop || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        const tick = async () => {
          if (stop || !video.current) return;
          try {
            const found = await det.detect(video.current);
            const code = found.find((f) => f.rawValue?.trim())?.rawValue.trim();
            if (code) {
              navigator.vibrate?.(60);
              onCode(code);
              return;
            }
          } catch {
            /* পরের ফ্রেমে আবার */
          }
          timer = setTimeout(tick, 200);
        };
        tick();
      } catch {
        setErr(t("ক্যামেরা চালু হয়নি। ব্রাউজারকে ক্যামেরার অনুমতি দিন।"));
      }
    })();
    return () => {
      stop = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, [onCode]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={onClose}>
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-black" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-2 text-white">
          <span className="text-sm">{t("বারকোড ক্যামেরার সামনে ধরুন")}</span>
          <button type="button" onClick={onClose} aria-label={t("বন্ধ করুন")}><X className="h-5 w-5" /></button>
        </div>
        <div className="relative aspect-[4/3] bg-black">
          <video ref={video} playsInline muted className="h-full w-full object-cover" />
          <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 -translate-y-1/2 bg-red-500/80" />
        </div>
        {err && <p className="p-3 text-sm text-red-300">{err}</p>}
      </div>
    </div>
  );
}

type Rec = { lang: string; interimResults: boolean; maxAlternatives: number; start: () => void; stop: () => void; onresult: ((e: { results: { 0: { transcript: string } }[] }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };

export function VoiceButton({ onText, className = "" }: { onText: (text: string) => void; className?: string }) {
  const [ok, setOk] = useState(false);
  const [on, setOn] = useState(false);
  const rec = useRef<Rec | null>(null);
  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    setOk(!!(w.SpeechRecognition ?? w.webkitSpeechRecognition));
  }, []);
  if (!ok) return null;
  function start() {
    const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const R = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!R) return;
    if (on) {
      rec.current?.stop();
      return;
    }
    const r = new R();
    r.lang = curLang() === "en" ? "en-US" : "bn-BD";
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onresult = (e) => {
      const text = e.results[0]?.[0]?.transcript?.trim();
      if (text) onText(text);
    };
    r.onend = () => setOn(false);
    r.onerror = () => setOn(false);
    rec.current = r;
    setOn(true);
    r.start();
  }
  return (
    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={start} className={`grid h-9 w-9 place-items-center rounded-lg ${on ? "animate-pulse bg-red-50 text-red-600" : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"} ${className}`} title={t("বলে খুঁজুন")} aria-label={t("বলে খুঁজুন")}>
      <Mic className="h-5 w-5" />
    </button>
  );
}

// প্রোডাক্টের কোডের ঘর, পাশে বারকোড পড়ার বোতাম (পড়া কোড ঘরে বসে)
export function CodeInput({ defaultValue, placeholder, className = "input" }: { defaultValue?: string; placeholder?: string; className?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="relative">
      <input ref={ref} name="code" className={`${className} pr-11`} defaultValue={defaultValue} placeholder={placeholder} />
      <div className="absolute top-1/2 right-1 -translate-y-1/2">
        <ScanButton onCode={(c) => { if (ref.current) { ref.current.value = c; ref.current.focus(); } }} />
      </div>
    </div>
  );
}
