import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  CircleAlert,
  MapPin,
  Search,
  ShieldCheck,
  TimerReset,
} from "lucide-react";
import type { MarketplaceItem } from "@/domain/marketplace";
import { formatSar } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SmartSearchExtras } from "@/components/home/marketplace-discovery";
import { localizeVehicleName } from "@/lib/vehicle-labels";

export function MarketplaceHero({
  highlight,
  liveCount,
  totalCount = 0,
  dataUnavailable = false,
}: {
  highlight?: MarketplaceItem;
  liveCount: number;
  totalCount?: number;
  dataUnavailable?: boolean;
}) {
  const highlightStatus =
    highlight?.status === "live"
      ? "مزاد مباشر"
      : highlight?.status === "upcoming"
        ? "مزاد قادم"
        : highlight?.status === "ended"
          ? "انتهى المزاد"
          : "المزاد متوقف";
  const priceLabel =
    highlight?.status === "upcoming"
      ? "مزايدة البداية"
      : highlight?.status === "ended"
        ? "آخر مزايدة"
        : "المزايدة الحالية";

  return (
    <section
      className="marketplace-hero relative overflow-hidden bg-[#0a2926] text-white"
      aria-labelledby="marketplace-hero-title"
    >
      <div
        className="absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(circle at 15% 20%, rgba(13,148,136,.32), transparent 34%), radial-gradient(circle at 85% 70%, rgba(245,158,11,.12), transparent 28%)",
        }}
        aria-hidden
      />
      <Container className="relative py-6 sm:py-8 lg:py-9">
        <div className="grid items-center gap-6 lg:grid-cols-[.9fr_1.1fr] lg:gap-9">
          <div className="z-10">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-white/90 backdrop-blur sm:mb-4">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-red-400" />
              </span>
              {liveCount.toLocaleString("ar-SA")} مزاد مباشر الآن
            </div>
            <h1
              id="marketplace-hero-title"
              className="text-[2.15rem] font-black leading-[1.12] tracking-[-.025em] sm:text-5xl lg:text-[3.25rem]"
            >
              <span className="block">مزادات السيارات</span>
              <span className="mt-1 block">تبدأ هنا<span className="text-[#6ee7d8]">.</span></span>
            </h1>
            <p className="mt-3 text-lg font-extrabold leading-8 text-[#6ee7d8] sm:mt-4 sm:text-xl">
              شفافية في العرض، وثقة في المزايدة.
            </p>
            <p className="mt-3 hidden max-w-xl text-sm leading-6 text-white/70 sm:block sm:text-base sm:leading-7">
              مزادات سيارات مباشرة من مختلف مدن المملكة. استعرض تفاصيل السيارة،
              تابع مجريات المزاد، وشارك في الوقت المناسب.
            </p>
            <form
              action="/auctions"
              className="mt-4 max-w-xl rounded-2xl border border-white/70 bg-white/95 p-2 shadow-[0_24px_60px_-28px_rgba(2,6,23,0.48)] ring-1 ring-black/5 backdrop-blur sm:mt-6 sm:p-2.5"
            >
              <div className="flex items-center gap-2">
              <label className="sr-only" htmlFor="home-market-search">
                دور على سيارة
              </label>
              <div className="relative min-w-0 flex-1">
                <Search className="absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="home-market-search"
                  name="q"
                  className="h-12 w-full rounded-xl bg-transparent ps-10 pe-3 text-sm text-slate-950 outline-none placeholder:text-slate-500 focus:bg-slate-50/70"
                  placeholder="الماركة، الموديل أو المدينة"
                />
              </div>
              <Button type="submit" className="h-12 min-w-20 px-5">
                دور
              </Button>
              </div>
              <details className="group hidden border-t border-slate-100 px-2 pt-2 text-slate-900">
                <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between rounded-lg px-1 text-xs font-bold text-slate-600 focus-visible:ring-2">حدد بحثك بدقة <span className="text-primary group-open:hidden">خيارات أكثر</span><span className="hidden text-primary group-open:inline">إخفاء</span></summary>
                <div className="grid gap-2 pb-2 sm:grid-cols-3">
                  <input name="make" list="hero-makes" className="h-10 rounded-lg border px-3 text-xs" placeholder="الماركة" />
                  <input name="model" className="h-10 rounded-lg border px-3 text-xs" placeholder="الموديل" />
                  <input name="yearFrom" type="number" min="1980" max="2030" className="h-10 rounded-lg border px-3 text-xs" placeholder="السنة" />
                  <input name="city" list="hero-cities" className="h-10 rounded-lg border px-3 text-xs" placeholder="المدينة" />
                  <select name="bodyType" className="h-10 rounded-lg border bg-white px-3 text-xs"><option value="">نوع الهيكل</option><option value="sedan">سيدان</option><option value="suv">دفع رباعي</option><option value="pickup">بيك أب</option><option value="coupe">كوبيه</option></select>
                  <select name="fuel" className="h-10 rounded-lg border bg-white px-3 text-xs"><option value="">الوقود</option><option value="petrol">بنزين</option><option value="diesel">ديزل</option><option value="hybrid">هجين</option><option value="electric">كهربائي</option></select>
                  <select name="transmission" className="h-10 rounded-lg border bg-white px-3 text-xs"><option value="">ناقل الحركة</option><option value="automatic">أوتوماتيك</option><option value="manual">يدوي</option></select>
                </div>
              </details>
              <datalist id="hero-makes"><option value="تويوتا" /><option value="لكزس" /><option value="مرسيدس" /><option value="فورد" /><option value="هيونداي" /></datalist>
              <datalist id="hero-cities"><option value="الرياض" /><option value="جدة" /><option value="الدمام" /><option value="الخبر" /><option value="القصيم" /></datalist>
            </form>
            <div className="hidden sm:block"><SmartSearchExtras /></div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold text-white/70 sm:mt-4">
              <span className="hidden items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 sm:inline-flex">
                <ShieldCheck className="h-4 w-4 text-[#6ee7d8]" /> معلومات
                السيارة في مكان واحد
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5">
                <TimerReset className="h-4 w-4 text-amber-300" />{" "}
                {totalCount.toLocaleString("ar-SA")} سيارة في السوق
              </span>
              <Link
                href="/compare"
                className="hidden items-center rounded-full border border-white/10 px-3 py-1.5 text-white hover:bg-white/10 sm:inline-flex"
              >
                قارن السيارات
              </Link>
            </div>
          </div>
          <div className="relative">
            {highlight ? (
              <div className="group relative aspect-[16/10] overflow-hidden rounded-2xl border border-white/20 bg-slate-900 shadow-[0_28px_70px_-30px_rgba(2,6,23,0.58)] ring-1 ring-white/10 transition duration-500 hover:-translate-y-1 lg:aspect-[16/9]">
                {highlight.imageUrl && (
                  <Image
                    src={highlight.imageUrl}
                    alt={localizeVehicleName(highlight.title)}
                    fill
                    priority
                    className="object-cover transition duration-700 ease-out group-hover:scale-[1.025]"
                    sizes="(max-width:1024px) 100vw, 55vw"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/5 to-black/10" />
                <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4">
                  <span
                    className={
                      highlight.status === "live"
                        ? "rounded-full bg-red-500 px-3 py-1.5 text-xs font-black shadow-lg"
                        : "rounded-full bg-black/55 px-3 py-1.5 text-xs font-black backdrop-blur"
                    }
                  >
                    {highlightStatus}
                  </span>
                </div>
                <div className="absolute inset-x-0 bottom-0 p-4 text-white sm:p-6">
                  <p className="flex items-center gap-1 text-xs font-bold text-white/65">
                    <MapPin className="h-3.5 w-3.5" /> {highlight.city} · ممشى{" "}
                    {highlight.mileageKm.toLocaleString("ar-SA")} كم
                  </p>
                  <h2 className="mt-1.5 text-xl font-black sm:text-3xl">
                    {localizeVehicleName(highlight.title)}
                  </h2>
                  <div className="mt-3 flex items-end justify-between gap-3 sm:mt-4">
                    <div>
                      <p className="text-xs text-white/65">{priceLabel}</p>
                      <p className="mt-1 text-2xl font-black sm:text-3xl">
                        {formatSar(
                          highlight.status === "upcoming"
                            ? highlight.startingBid
                            : highlight.currentBid,
                        )}
                      </p>
                    </div>
                    <Button asChild variant="accent" size="lg">
                      <Link href={`/auctions/${highlight.id}`}>
                        {highlight.status === "live"
                          ? "ادخل المزاد"
                          : "شوف السيارة"}{" "}
                        <ArrowLeft />
                      </Link>
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid aspect-[16/10] place-items-center rounded-[1.75rem] border border-dashed border-white/20 bg-white/5 p-8 text-center text-white/70">
                <div>
                  {dataUnavailable ? (
                    <CircleAlert className="mx-auto mb-3 h-9 w-9" />
                  ) : null}
                  <p className="font-bold text-white">
                    {dataUnavailable
                      ? "ما قدرنا نحدّث المزادات الآن"
                      : "ما فيه مزادات منشورة الآن"}
                  </p>
                  <p className="mt-2 text-sm leading-6">
                    {dataUnavailable
                      ? "جرّب تحديث الصفحة بعد قليل، أو ادخل سوق المزادات."
                      : "أول ما ينزل مزاد جديد بتلقاه هنا."}
                  </p>
                  <Button
                    asChild
                    variant="outline"
                    className="mt-4 border-white/20 bg-white/10 text-white"
                  >
                    <Link href="/auctions">ادخل سوق المزادات</Link>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}
