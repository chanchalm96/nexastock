"use client";

import { useEffect, useRef, useState } from "react";
import { t, trList } from "@/lib/i18n";
import { Minus, Plus } from "lucide-react";

export type CropBox = { x: number; y: number; w: number; h: number }; // ছবির আসল পিক্সেলে

export type Aspect = { label: string; ratio: number | "image" };

export const ASPECTS = {
  image: { label: "যেমন আছে", ratio: "image" },
  square: { label: "বর্গ", ratio: 1 },
  wide: { label: "চওড়া", ratio: 2 },
} satisfies Record<string, Aspect>;

const VIEW = 288; // কাটার ঘরের চওড়া (px)

// ছবি টেনে সরানো আর বড়-ছোট করে কোন অংশ রাখবেন বাছার জায়গা।
// onDone পায় ছবির আসল পিক্সেলে কাটা অংশ আর লোড করা ছবি।
export function ImageCropper({
  src,
  aspects,
  title,
  onDone,
  onCancel,
  doneLabel,
}: {
  src: string;
  aspects: Aspect[];
  title?: string;
  doneLabel?: string;
  onDone: (box: CropBox, img: HTMLImageElement) => void;
  onCancel: () => void;
}) {
  const list = trList(aspects);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [aspectIdx, setAspectIdx] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const drag = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);
  const pinch = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStart = useRef<{ d: number; z: number } | null>(null);

  useEffect(() => {
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = src;
  }, [src]);

  const iw = img?.naturalWidth || 1;
  const ih = img?.naturalHeight || 1;
  const a = list[aspectIdx]?.ratio ?? "image";
  const ratio = a === "image" ? iw / ih : a;
  const W = ratio >= 1 ? VIEW : Math.round(VIEW * ratio);
  const H = ratio >= 1 ? Math.round(VIEW / ratio) : VIEW;
  const base = Math.max(W / iw, H / ih);
  const s = base * zoom;

  function clamp(o: { x: number; y: number }, sc = s) {
    return {
      x: Math.min(0, Math.max(W - iw * sc, o.x)),
      y: Math.min(0, Math.max(H - ih * sc, o.y)),
    };
  }

  // মাপ বা ধরন বদলালে মাঝখানে বসানো
  useEffect(() => {
    if (!img) return;
    setZoom(1);
    setOff({ x: (W - iw * base) / 2, y: (H - ih * base) / 2 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, aspectIdx]);

  function zoomTo(z: number) {
    const nz = Math.min(5, Math.max(1, z));
    const ns = base * nz;
    // মাঝের বিন্দু একই জায়গায় থাকে
    const cx = (W / 2 - off.x) / s;
    const cy = (H / 2 - off.y) / s;
    setZoom(nz);
    setOff(clamp({ x: W / 2 - cx * ns, y: H / 2 - cy * ns }, ns));
  }

  function done() {
    if (!img) return;
    const box = { x: -off.x / s, y: -off.y / s, w: W / s, h: H / s };
    box.w = Math.min(iw, box.w);
    box.h = Math.min(ih, box.h);
    onDone(box, img);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="card w-full max-w-sm space-y-3 p-4">
        <div className="font-semibold">{title ?? t("ছবি কেটে বসান")}</div>
        {list.length > 1 && (
          <div className="flex gap-1.5">
            {list.map((x, i) => (
              <button
                key={x.label}
                type="button"
                className={`rounded-full border px-3 py-1 text-sm ${i === aspectIdx ? "border-brand-600 bg-brand-50 font-medium text-brand-700" : "border-slate-300 text-slate-600"}`}
                onClick={() => setAspectIdx(i)}
              >
                {x.label}
              </button>
            ))}
          </div>
        )}
        <div className="flex justify-center rounded-lg bg-[repeating-conic-gradient(#e2e8f0_0_25%,#fff_0_50%)] bg-[length:16px_16px] p-2">
          <div
            className="relative touch-none overflow-hidden rounded-md outline outline-2 outline-brand-600 select-none"
            style={{ width: W, height: H, cursor: drag.current ? "grabbing" : "grab" }}
            onPointerDown={(e) => {
              (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
              pinch.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
              if (pinch.current.size === 2) {
                const [p, q] = [...pinch.current.values()];
                pinchStart.current = { d: Math.hypot(p.x - q.x, p.y - q.y), z: zoom };
                drag.current = null;
              } else {
                drag.current = { px: e.clientX, py: e.clientY, ox: off.x, oy: off.y };
              }
            }}
            onPointerMove={(e) => {
              if (pinch.current.has(e.pointerId)) pinch.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
              if (pinch.current.size === 2 && pinchStart.current) {
                const [p, q] = [...pinch.current.values()];
                zoomTo(pinchStart.current.z * (Math.hypot(p.x - q.x, p.y - q.y) / pinchStart.current.d));
                return;
              }
              const d = drag.current;
              if (d) setOff(clamp({ x: d.ox + e.clientX - d.px, y: d.oy + e.clientY - d.py }));
            }}
            onPointerUp={(e) => {
              pinch.current.delete(e.pointerId);
              if (pinch.current.size < 2) pinchStart.current = null;
              drag.current = null;
            }}
            onPointerCancel={(e) => {
              pinch.current.delete(e.pointerId);
              pinchStart.current = null;
              drag.current = null;
            }}
            onWheel={(e) => zoomTo(zoom * (e.deltaY < 0 ? 1.1 : 0.9))}
          >
            {img && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={src}
                alt=""
                draggable={false}
                className="pointer-events-none absolute max-w-none"
                style={{ left: off.x, top: off.y, width: iw * s, height: ih * s }}
              />
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="btn-secondary h-8 w-8 p-0" onClick={() => zoomTo(zoom - 0.25)} aria-label={t("ছোট করুন")}><Minus className="h-4 w-4" /></button>
          <input type="range" min={1} max={5} step={0.01} value={zoom} onChange={(e) => zoomTo(Number(e.target.value))} className="flex-1 accent-brand-600" aria-label={t("বড়-ছোট")} />
          <button type="button" className="btn-secondary h-8 w-8 p-0" onClick={() => zoomTo(zoom + 0.25)} aria-label={t("বড় করুন")}><Plus className="h-4 w-4" /></button>
        </div>
        <p className="text-xs text-slate-500">{t("ছবি টেনে সরান, বড়-ছোট করে যে অংশ রাখবেন সেটা ঘরের মধ্যে আনুন।")}</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onCancel}>{t("বাতিল")}</button>
          <button type="button" className="btn-primary" disabled={!img} onClick={done}>{doneLabel ?? t("বসান")}</button>
        </div>
      </div>
    </div>
  );
}

// কাটা অংশ ক্যানভাসে এঁকে data URL (সবচেয়ে বড় দিক max পিক্সেল)
export function cropToDataUrl(img: HTMLImageElement, box: CropBox, max: number, opts: { whiteBg?: boolean; png?: boolean; limit?: number } = {}): string {
  const scale = Math.min(1, max / Math.max(box.w, box.h));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(box.w * scale));
  c.height = Math.max(1, Math.round(box.h * scale));
  const g = c.getContext("2d")!;
  if (opts.whiteBg) {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
  }
  g.drawImage(img, box.x, box.y, box.w, box.h, 0, 0, c.width, c.height);
  const limit = opts.limit ?? 240_000;
  if (opts.png) {
    const png = c.toDataURL("image/png");
    if (png.length < limit) return png;
  }
  const jpg = c.toDataURL("image/jpeg", 0.85);
  return jpg.length < limit ? jpg : c.toDataURL("image/jpeg", 0.6);
}

// রসিদের লোগো থেকে দোকানের ছবি: লোগোর কোন বর্গ অংশ (০-১ ভাগে) CSS background দিয়ে দেখানো
export function cropStyle(src: string, crop: { x: number; y: number; w: number; h: number } | null | undefined): React.CSSProperties {
  if (!crop) return { backgroundImage: `url("${src}")`, backgroundSize: "contain", backgroundPosition: "center", backgroundRepeat: "no-repeat" };
  const pos = (p: number, size: number) => (size >= 1 ? 0 : (p / (1 - size)) * 100);
  return {
    backgroundImage: `url("${src}")`,
    backgroundSize: `${100 / crop.w}% ${100 / crop.h}%`,
    backgroundPosition: `${pos(crop.x, crop.w)}% ${pos(crop.y, crop.h)}%`,
    backgroundRepeat: "no-repeat",
  };
}
