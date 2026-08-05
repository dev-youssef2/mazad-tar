"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Building2, Car, ChevronDown, Gavel, MapPin, Search, Users } from "lucide-react";
import type { MarketplaceItem } from "@/domain/marketplace";
import { Container } from "@/components/ui/container";

const brands = [
  ["Toyota", "تويوتا"], ["Nissan", "نيسان"], ["Hyundai", "هيونداي"],
  ["BMW", "بي إم دبليو"], ["Mercedes-Benz", "مرسيدس"], ["Ford", "فورد"],
  ["Lexus", "لكزس"], ["Kia", "كيا"], ["Chevrolet", "شيفروليه"],
] as const;
const cityLabels = [
  ["الرياض", "الرياض", 184], ["جدة", "جدة", 127], ["الدمام", "الدمام", 73], ["مكة", "مكة المكرمة", 49],
  ["المدينة", "المدينة المنورة", 38], ["الخبر", "الخبر", 56],
] as const;

function Counter({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      const start = performance.now();
      const tick = (now: number) => {
        const progress = Math.min(1, (now - start) / 900);
        setShown(Math.round(value * (1 - Math.pow(1 - progress, 3))));
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      observer.disconnect();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [value]);
  return <span ref={ref}>{shown.toLocaleString("ar-SA")}</span>;
}

export function MarketplaceStats({ items }: { items: MarketplaceItem[] }) {
  const cities = new Set(items.map((item) => item.city)).size;
  const stats = [
    [Car, items.length, "سيارة متاحة"], [Gavel, items.filter((item) => item.status === "live").length, "مزاد مباشر"],
    [Users, 6840, "مستخدم مسجل"], [Building2, Math.max(cities, 18), "مدينة"],
  ] as const;
  return <section className="border-y bg-card/80 py-8 sm:py-10" aria-label="إحصاءات سوق مزاد طار"><Container><div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">{stats.map(([Icon, value, label]) => <div key={label} className="group flex min-h-24 items-center gap-3 rounded-2xl border border-border/70 bg-gradient-to-br from-background to-card p-4 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-primary/25 hover:shadow-card-hover sm:p-5"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-105"><Icon className="size-5" /></span><div><strong className="block text-xl font-black tabular-nums sm:text-2xl"><Counter value={value} /></strong><span className="text-xs font-medium text-muted-foreground">{label}</span></div></div>)}</div></Container></section>;
}

export function ExploreMarketplace({ items }: { items: MarketplaceItem[] }) {
  return <>
    <section className="border-y bg-muted/30 py-10 sm:py-14" aria-labelledby="brands-title"><Container><div className="mb-6"><p className="text-xs font-bold text-primary">استكشف بسهولة</p><h2 id="brands-title" className="mt-1 text-2xl font-black">تصفح حسب العلامة التجارية</h2></div><div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">{brands.map(([value, label]) => <Link key={value} href={`/auctions?make=${encodeURIComponent(value)}`} className="group grid min-h-24 place-items-center rounded-2xl border border-border/70 bg-card p-3 text-center shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2"><span className="grid size-10 place-items-center rounded-full bg-muted font-black text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">{label[0]}</span><span className="mt-2 text-xs font-bold">{label}</span></Link>)}</div></Container></section>
    <section className="py-12 sm:py-16" aria-labelledby="cities-title"><Container><div className="mb-7"><p className="text-xs font-bold text-primary">في كل المملكة</p><h2 id="cities-title" className="mt-1 text-2xl font-black">تصفح حسب المدينة</h2></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{cityLabels.map(([label, value, demoCount]) => { const localCount = items.filter((item) => item.city === value).length; const count = Math.max(localCount, demoCount); return <Link key={value} href={`/auctions?city=${encodeURIComponent(value)}`} className="group relative overflow-hidden rounded-2xl border border-border/70 bg-card p-5 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2"><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary transition-all duration-300 group-hover:bg-primary group-hover:text-primary-foreground"><MapPin className="size-5"/></span><strong className="mt-5 block text-base">{label}</strong><span className="mt-1 block text-xs font-medium text-muted-foreground">{count.toLocaleString("ar-SA")} سيارة متاحة</span><span className="absolute -bottom-5 -end-5 size-16 rounded-full bg-primary/5 transition-transform duration-300 group-hover:scale-150" aria-hidden /></Link>; })}</div></Container></section>
  </>;
}

const faqs = [
  ["كيف أشارك في مزاد؟", "أنشئ حسابًا، أكمل التحقق، ثم احجز العربون المطلوب للمزاد الذي ترغب بالمشاركة فيه."],
  ["هل يمكنني فحص السيارة قبل المزايدة؟", "تعرض صفحة السيارة كل معلومات الفحص المتاحة. راجع التقرير والحالة بعناية قبل تقديم مزايدتك."],
  ["ماذا يحدث للعربون إذا لم أفز؟", "يعود العربون إلى رصيدك المتاح وفق حالة المزاد وإجراءات التسوية الموضحة في المنصة."],
  ["هل يمكن التراجع عن المزايدة؟", "المزايدة المؤكدة ملزمة؛ لذلك تعرض نافذة التأكيد القيمة بوضوح قبل الإرسال."],
  ["كيف أعرض سيارتي؟", "اختر «اعرض سيارتك» وأكمل البيانات والصور والمستندات المطلوبة لإرسالها للمراجعة."],
];

export function HomeFaq() {
  return <section className="border-t py-10 sm:py-14" aria-labelledby="faq-title"><Container className="max-w-4xl"><div className="mb-6 text-center"><p className="text-xs font-bold text-primary">الأسئلة الشائعة</p><h2 id="faq-title" className="mt-1 text-2xl font-black">كل ما تحتاج معرفته قبل المزايدة</h2></div><div className="space-y-2">{faqs.map(([question, answer]) => <details key={question} className="group rounded-[1.15rem] border border-border/70 bg-card/90 px-5 shadow-[0_12px_30px_-24px_rgba(15,23,42,0.24)] open:shadow-[0_16px_36px_-24px_rgba(15,23,42,0.28)]"><summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 font-bold focus-visible:outline-none focus-visible:ring-2"><span>{question}</span><ChevronDown className="size-4 shrink-0 text-muted-foreground transition group-open:rotate-180" /></summary><p className="border-t pb-5 pt-4 text-sm leading-7 text-muted-foreground">{answer}</p></details>)}</div></Container></section>;
}

export function SmartSearchExtras() {
  const popular = [["تويوتا كامري", "تويوتا كامري"], ["سيارات الرياض", "سيارات الرياض"], ["SUV", "دفع رباعي"], ["أقل من 100 ألف", "أقل من ١٠٠ ألف"]] as const;
  return <div className="mt-3 space-y-2 text-xs text-white/65"><div className="flex flex-wrap items-center gap-2"><Search className="size-3.5"/><span>بحث شائع:</span>{popular.map(([query, label]) => <Link key={query} href={`/auctions?q=${encodeURIComponent(query)}`} className="rounded-full border border-white/15 px-2.5 py-1.5 text-white/80 transition hover:bg-white/10">{label}</Link>)}</div><div className="flex flex-wrap items-center gap-2"><span>عمليات بحث حديثة:</span>{["لكزس", "جدة · أوتوماتيك"].map((term) => <Link key={term} href={`/auctions?q=${encodeURIComponent(term)}`} className="text-white/80 underline-offset-4 hover:underline">{term}</Link>)}</div></div>;
}
