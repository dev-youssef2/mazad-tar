"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import type { MarketplaceItem } from "@/domain/marketplace";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function VehicleGallery({ item }: { item: MarketplaceItem }) {
  const images = item.images.length ? item.images : item.imageUrl ? [{ id: "cover", url: item.imageUrl, isCover: true, sortOrder: 0 }] : [];
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const show = (index: number) => { setActive(index); dialog.current?.showModal(); };
  const move = (direction: number) => setActive((current) => (current + direction + images.length) % images.length);
  useEffect(() => {
    const node = dialog.current;
    const key = (event: KeyboardEvent) => { if (event.key === "ArrowLeft") move(1); if (event.key === "ArrowRight") move(-1); };
    node?.addEventListener("keydown", key);
    return () => node?.removeEventListener("keydown", key);
  });
  if (!images.length) return <div className="grid aspect-[16/10] place-items-center rounded-2xl border border-dashed bg-muted text-muted-foreground">الصور قيد التجهيز</div>;
  return <><div className="grid gap-2 sm:grid-cols-4 sm:grid-rows-2"><button type="button" onClick={() => show(0)} className="group relative aspect-[16/11] overflow-hidden rounded-2xl bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:col-span-3 sm:row-span-2 sm:aspect-auto" aria-label="فتح معرض الصور"><Image src={images[0].url} alt={`${item.title} - الصورة الرئيسية`} fill priority className="object-cover transition group-hover:scale-[1.02]" sizes="(max-width:640px) 100vw, 75vw" /><span className="absolute end-3 bottom-3 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-black/65 px-3 py-1.5 text-xs font-bold text-white"><Expand className="h-3.5 w-3.5" /> عرض الصور</span></button>{images.slice(1, 3).map((image, index) => <button type="button" key={image.id} onClick={() => show(index + 1)} className="relative hidden min-h-32 overflow-hidden rounded-2xl bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:block" aria-label={`فتح الصورة ${index + 2}`}><Image src={image.url} alt={`${item.title} - صورة ${index + 2}`} fill className="object-cover" sizes="25vw" />{index === 1 && images.length > 3 && <span className="absolute inset-0 grid place-items-center bg-black/55 text-lg font-black text-white">+{images.length - 3}</span>}</button>)}</div>
    {images.length > 1 && <div className="mt-2 flex snap-x gap-2 overflow-x-auto pb-2 sm:hidden" aria-label="صور السيارة المصغرة">{images.map((image, index) => <button key={image.id} type="button" onClick={() => show(index)} aria-label={`فتح الصورة ${index + 1}`} aria-current={active === index ? "true" : undefined} className={cn("relative h-16 w-24 shrink-0 snap-start overflow-hidden rounded-lg border-2 focus-visible:outline-none focus-visible:ring-2", active === index ? "border-primary" : "border-transparent")}><Image src={image.url} alt="" fill className="object-cover" sizes="96px" /></button>)}</div>}
    {item.videoUrl && <section className="mt-4 overflow-hidden rounded-2xl border bg-black shadow-lg" aria-label={`فيديو ${item.title}`}><video className="aspect-video w-full object-contain" controls playsInline preload="metadata" poster={images[0].url}><source src={item.videoUrl} type="video/mp4" />متصفحك لا يدعم تشغيل الفيديو.</video></section>}
    <dialog ref={dialog} aria-label={`معرض صور ${item.title}`} className="m-auto h-dvh w-screen max-w-none bg-black/95 p-0 text-white backdrop:bg-black/80"><div className="relative grid h-full place-items-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:p-10"><Button type="button" size="icon" variant="secondary" className="absolute end-[max(1rem,env(safe-area-inset-right))] top-[max(1rem,env(safe-area-inset-top))] z-10 h-11 w-11" onClick={() => dialog.current?.close()} aria-label="إغلاق معرض الصور"><X /></Button>{images.length > 1 && <button type="button" onClick={() => move(-1)} className="absolute start-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-white/15 hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" aria-label="الصورة السابقة"><ChevronRight /></button>}<div className="relative h-[80vh] w-[90vw]"><Image src={images[active].url} alt={`${item.title} - صورة ${active + 1}`} fill className="object-contain" sizes="100vw" /></div>{images.length > 1 && <button type="button" onClick={() => move(1)} className="absolute end-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-white/15 hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" aria-label="الصورة التالية"><ChevronLeft /></button>}<p className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] text-sm font-bold" aria-live="polite">صورة {active + 1} من {images.length}</p></div></dialog></>;
}
