import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Gavel,
  Info,
  MapPin,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { createClientOptional } from "@/lib/supabase/server";
import { marketplaceService } from "@/services/marketplace-service";
import { demoMarketplace } from "@/mock/marketplace-demo";
import { isShowcaseDataEnabled } from "@/lib/showcase";
import { auctionHeat, type MarketplaceItem } from "@/domain/marketplace";
import { formatSar } from "@/lib/format";
import { featureLabels, localizeVehicleName, vehicleLabel } from "@/lib/vehicle-labels";
import { VehicleGallery } from "@/components/marketplace/vehicle-gallery";
import { VehicleActions } from "@/components/marketplace/vehicle-actions";
import { VehicleDetailTabs } from "@/components/marketplace/vehicle-detail-tabs";
import { VehicleIntelligenceSection } from "@/components/intelligence/vehicle-intelligence-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { Skeleton } from "@/components/ui/skeleton";

type Props = { params: Promise<{ id: string }> };

async function load(id: string) {
  const demo = isShowcaseDataEnabled() ? demoMarketplace.getVehicle(id) : null;
  if (demo) return demo;
  const client = await createClientOptional();
  if (!client) return null;
  return marketplaceService.getVehicle(client, id).catch(() => null);
}

function statusMeta(item: MarketplaceItem) {
  if (item.status === "live")
    return { label: "مزاد مباشر", variant: "live" as const };
  if (item.status === "upcoming")
    return { label: "مزاد قادم", variant: "softUpcoming" as const };
  if (item.status === "ended")
    return { label: "انتهى المزاد", variant: "softEnded" as const };
  return { label: "المزاد متوقف", variant: "warning" as const };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const item = await load(id);
  if (!item) return { title: "السيارة غير متاحة" };
  const description = `${item.title}، موديل ${item.year}، ${item.mileageKm.toLocaleString("ar-SA")} كم في ${item.city}.`;
  return {
    title: item.title,
    description,
    alternates: { canonical: `/vehicles/${id}` },
    openGraph: {
      title: item.title,
      description,
      url: `/vehicles/${id}`,
      type: "website",
      images: item.imageUrl ? [{ url: item.imageUrl, alt: item.title }] : [],
    },
  };
}

export default async function VehicleDetailsPage({ params }: Props) {
  const { id } = await params;
  const item = await load(id);
  if (!item) notFound();
  const heat = auctionHeat(item);
  const features = featureLabels(item.features);
  const status = statusMeta(item);
  const specs = [
    ["الماركة", localizeVehicleName(item.make)],
    ["الموديل", localizeVehicleName(item.model)],
    ["السنة", item.year],
    ["الممشى", `${item.mileageKm.toLocaleString("ar-SA")} كم`],
    ["الوقود", vehicleLabel(item.fuel)],
    ["ناقل الحركة", vehicleLabel(item.transmission)],
    ["الهيكل", vehicleLabel(item.bodyType)],
    ["اللون الخارجي", vehicleLabel(item.exteriorColor)],
    [
      "المحرك",
      item.engineSize
        ? `${item.engineSize} ${item.engineSizeUnit}`
        : "لم تُنشر",
    ],
    ["القوة", item.enginePowerHp ? `${item.enginePowerHp} حصان` : "لم تُنشر"],
    ["المواصفات", vehicleLabel(item.regionalSpecs)],
    ["الحالة", vehicleLabel(item.condition)],
  ];
  const inspection = [
    ["المحرك", item.engineStatus],
    ["ناقل الحركة", item.gearboxStatus],
    ["الشاصي", item.chassisStatus],
    ["الطلاء", item.paintStatus],
    ["الحوادث", item.accidentHistory],
    ["سجل الصيانة", item.serviceHistory],
  ];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Vehicle",
    name: item.title,
    image: item.images.map((image) => image.url),
    vehicleModelDate: String(item.year),
    mileageFromOdometer: {
      "@type": "QuantitativeValue",
      value: item.mileageKm,
      unitCode: "KMT",
    },
    fuelType: item.fuel,
    vehicleTransmission: item.transmission,
    offers: {
      "@type": "Offer",
      priceCurrency: "SAR",
      price: item.currentBid,
      availability: "https://schema.org/InStock",
      url: `/vehicles/${item.vehicleId}`,
    },
  };

  return (
    <>
      {!item.isDemo && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replaceAll("<", "\\u003c"),
          }}
        />
      )}
      <Container className="pb-28 pt-5 sm:py-8">
        <nav
          aria-label="مسار التنقل"
          className="mb-4 text-xs text-muted-foreground"
        >
          <Link href="/auctions" className="hover:text-primary">
            المزادات
          </Link>{" "}
          <span aria-hidden>/</span> <span>{item.title}</span>
        </nav>
        {item.isDemo && (
          <div className="brand-glass mb-4 flex items-start gap-2 rounded-xl border border-primary/15 px-4 py-3 text-xs leading-5 text-muted-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <p>
              <strong className="text-foreground">نموذج عرض.</strong>{" "}
              معلومات السيارة توضح شكل تجربة المزاد قبل نشر المخزون الفعلي.
            </p>
          </div>
        )}
        <VehicleGallery item={item} />
        <div className="mt-6 grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_370px]">
          <main className="min-w-0 space-y-6">
            <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={status.variant}>{status.label}</Badge>
                <Badge variant="outline">
                  <MapPin className="h-3 w-3" /> {item.city}
                </Badge>
                {item.status !== "ended" && (
                  <Badge variant="outline">
                    <TrendingUp className="h-3 w-3" /> {heat.label}
                  </Badge>
                )}
              </div>
              <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">
                {item.title}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {item.year} · {item.mileageKm.toLocaleString("ar-SA")} كم ·{" "}
                {vehicleLabel(item.condition)}
              </p>
              <div className="mt-5">
                <VehicleActions vehicleId={item.vehicleId} title={item.title} />
              </div>
            </section>

            <Suspense
              fallback={
                <div
                  className="rounded-2xl border border-primary/25 bg-card p-5"
                  aria-label="جاري تجهيز ملخص حالة السيارة"
                >
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-24 w-24 shrink-0 rounded-full" />
                    <div className="w-full space-y-3">
                      <Skeleton className="h-7 w-48 max-w-full" />
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-4/5" />
                    </div>
                  </div>
                </div>
              }
            >
              <VehicleIntelligenceSection vehicle={item} />
            </Suspense>

            <VehicleDetailTabs
              specs={specs.map(([label, value]) => [String(label), value] as [string, string | number])}
              inspection={inspection.map(([label, value]) => [String(label), vehicleLabel(value) === "—" ? "لم تُنشر" : vehicleLabel(value)] as [string, string])}
              bidCount={item.bidCount}
            />

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardCheck className="text-primary" /> ماذا نعرف عن حالة
                  السيارة؟
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-2">
                  {inspection.map(([label, value]) => (
                    <div
                      key={String(label)}
                      className="flex items-center justify-between rounded-xl border p-3"
                    >
                      <span className="text-sm text-muted-foreground">
                        {label}
                      </span>
                      <strong className="text-sm">
                        {vehicleLabel(value) === "—"
                          ? "لم تُنشر"
                          : vehicleLabel(value)}
                      </strong>
                    </div>
                  ))}
                </div>
                <p className="mt-4 rounded-xl bg-muted/50 p-4 text-sm leading-7 text-muted-foreground">
                  {item.descriptionAr ||
                    item.descriptionEn ||
                    "لم يُنشر وصف إضافي للسيارة."}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>هل مواصفاتها مناسبة لك؟</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-3">
                {specs.map(([label, value]) => (
                  <div key={String(label)} className="bg-card p-3">
                    <p className="text-xs text-muted-foreground">{label}</p>
                    <p className="mt-1 text-sm font-bold">{value}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>المزايا والتجهيزات</CardTitle>
              </CardHeader>
              <CardContent>
                {features.length ? (
                  <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-center gap-2 rounded-lg bg-muted/50 p-3 text-sm"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    لم تُنشر تفاصيل التجهيزات لهذه السيارة.
                  </p>
                )}
              </CardContent>
            </Card>

            <div className="grid gap-4 sm:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileCheck2 className="text-primary" /> ما المتاح عن
                    المستندات؟
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p className="flex items-center justify-between gap-3 rounded-lg border p-3">
                    <span>استمارة السيارة</span>
                    <span className="text-end text-muted-foreground">
                      حالة التحقق غير منشورة
                    </span>
                  </p>
                  <p className="flex items-center justify-between gap-3 rounded-lg border p-3">
                    <span>إثبات الملكية</span>
                    <span className="text-end text-muted-foreground">
                      حالة التحقق غير منشورة
                    </span>
                  </p>
                  <p className="text-xs leading-5 text-muted-foreground">
                    لا نعرض علامة تحقق من دون دليل منشور.
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ShieldCheck className="text-primary" /> هل يوجد تقرير فحص
                    كامل؟
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-7 text-muted-foreground">
                    لا يوجد تقرير كامل منشور حاليًا. راجع معلومات الحالة المتاحة
                    أعلاه قبل المزايدة.
                  </p>
                  <Button variant="outline" disabled className="mt-3 w-full">
                    التقرير غير متاح
                  </Button>
                </CardContent>
              </Card>
            </div>
          </main>

          <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:self-start">
            <Card className="overflow-hidden border-primary/25 shadow-xl">
              <div className="surface-brand p-5 text-white">
                <p className="text-sm text-white/70">
                  {item.status === "upcoming"
                    ? "مزايدة البداية"
                    : item.status === "ended"
                      ? "آخر مزايدة"
                      : "المزايدة الحالية"}
                </p>
                <p className="mt-1 text-3xl font-black">
                  {item.currentBid > 0
                    ? formatSar(
                        item.status === "upcoming"
                          ? item.startingBid
                          : item.currentBid,
                      )
                    : "ما تحدد بعد"}
                </p>
                {item.status === "live" && (
                  <p className="mt-2 text-xs text-white/70">
                    الحد الأدنى للمزايدة التالية {formatSar(item.nextMinimumBid)}
                  </p>
                )}
              </div>
              <CardContent className="space-y-4 pt-5">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-muted/50 p-3 text-center">
                    <Gavel className="mx-auto h-4 w-4" />
                    <strong className="mt-1 block">
                      {item.bidCount.toLocaleString("ar-SA")}
                    </strong>
                    <span className="text-xs text-muted-foreground">
                      مزايدة
                    </span>
                  </div>
                  <div className="rounded-xl bg-muted/50 p-3 text-center">
                    <CalendarClock className="mx-auto h-4 w-4" />
                    <strong className="mt-1 block">
                      {item.participantCount.toLocaleString("ar-SA")}
                    </strong>
                    <span className="text-xs text-muted-foreground">مزايد</span>
                  </div>
                </div>
                {item.id.startsWith("vehicle-") ? (
                  <Button
                    asChild
                    size="lg"
                    variant="outline"
                    className="w-full"
                  >
                    <Link href="/auctions">شوف المزادات المتاحة</Link>
                  </Button>
                ) : (
                  <Button asChild size="lg" className="w-full">
                    <Link href={`/auctions/${item.id}`}>
                      <Gavel />{" "}
                      {item.status === "live"
                        ? "ادخل المزاد"
                        : item.status === "ended"
                          ? "شوف نتيجة المزاد"
                          : "شوف موعد المزاد"}
                    </Link>
                  </Button>
                )}
                {item.reservationAmount > 0 && item.status !== "ended" && (
                  <p className="text-center text-xs text-muted-foreground">
                    العربون المطلوب {formatSar(item.reservationAmount)}
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserRound className="text-primary" /> عن العارض
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="font-bold">
                  {item.seller.display_name || "اسم العارض غير منشور"}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {item.seller.city || item.city} ·{" "}
                  {item.seller.seller_type
                    ? vehicleLabel(item.seller.seller_type)
                    : "نوع الحساب غير منشور"}
                </p>
                <p className="mt-3 text-xs leading-5 text-muted-foreground">
                  نعرض المعلومات المنشورة فقط، وما نعرض علامة توثيق بدون حالة
                  منشورة.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="text-accent" /> أين وصلت السيارة؟
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="space-y-3 text-sm">
                  {[
                    ["نشر السيارة", true],
                    ["تحديد موعد المزاد", !item.id.startsWith("vehicle-")],
                    ["بدء المزايدة", ["live", "ended"].includes(item.status)],
                    ["انتهاء المزاد", item.status === "ended"],
                  ].map(([label, complete], index) => (
                    <li key={String(label)} className="flex items-center gap-3">
                      <span
                        className={`grid h-7 w-7 place-items-center rounded-full text-xs font-black ${complete ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                      >
                        {index + 1}
                      </span>
                      <span
                        className={
                          complete ? "font-bold" : "text-muted-foreground"
                        }
                      >
                        {label}
                      </span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          </aside>
        </div>
      </Container>
      {!item.id.startsWith("vehicle-") && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 px-4 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-md items-center justify-between gap-3">
            <div>
              <p className="text-[11px] text-muted-foreground">
                {item.status === "upcoming"
                  ? "مزايدة البداية"
                  : item.status === "ended"
                    ? "آخر مزايدة"
                    : "المزايدة الحالية"}
              </p>
              <p className="font-black text-primary">
                {formatSar(
                  item.status === "upcoming"
                    ? item.startingBid
                    : item.currentBid,
                )}
              </p>
            </div>
            <Button asChild size="lg">
              <Link href={`/auctions/${item.id}`}>
                <Gavel />{" "}
                {item.status === "live"
                  ? "ادخل المزاد"
                  : item.status === "ended"
                    ? "شوف النتيجة"
                    : "شوف الموعد"}
              </Link>
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
