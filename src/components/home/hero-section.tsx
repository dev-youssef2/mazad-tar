import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { Auction, Locale } from "@/types";
import type { Dictionary } from "@/i18n/dictionaries/ar";
import { formatNumber } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { AuctionStatusBadge } from "@/components/auction/auction-status-badge";

type HeroSectionProps = {
  dict: Dictionary;
  locale: Locale;
  dir: "rtl" | "ltr";
  liveCount: number;
  highlight?: Auction;
};

export function HeroSection({
  dict,
  locale,
  dir,
  liveCount,
  highlight,
}: HeroSectionProps) {
  const vehicle = highlight?.vehicle;

  return (
    <section
      className="border-b bg-background"
      aria-labelledby="home-hero-title"
    >
      <Container className="py-6 sm:py-8 lg:py-10">
        <div className="grid items-stretch gap-5 lg:grid-cols-12 lg:gap-8">
          <div className="flex flex-col justify-center lg:col-span-5">
            {liveCount > 0 ? (
              <p className="mb-3 text-sm font-semibold text-live">
                {formatNumber(liveCount, locale)} {dict.home.heroLiveCount}
              </p>
            ) : null}
            <h1
              id="home-hero-title"
              className="text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-4xl"
            >
              {dict.home.heroTitle}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              {dict.home.heroSub}
            </p>
            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href="/auctions" prefetch>
                  {dict.home.ctaBrowse}
                  <ArrowLeft
                    className={dir === "ltr" ? "rotate-180" : undefined}
                    aria-hidden
                  />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="w-full sm:w-auto"
              >
                <Link href="/submit-vehicle" prefetch>
                  {dict.home.ctaSubmit}
                </Link>
              </Button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border bg-muted sm:aspect-[2/1] lg:aspect-[16/9]">
              {vehicle ? (
                <>
                  <Image
                    src={vehicle.imageUrl}
                    alt={vehicle.title}
                    fill
                    priority
                    className="object-cover"
                    sizes="(max-width:1024px) 100vw, 58vw"
                    quality={72}
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent"
                    aria-hidden
                  />
                  <div className="absolute start-3 top-3">
                    {highlight ? (
                      <AuctionStatusBadge
                        status={highlight.status}
                        label={dict.common.status[highlight.status]}
                      />
                    ) : null}
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
                    <p className="line-clamp-1 text-base font-bold text-white sm:text-lg">
                      {vehicle.title}
                    </p>
                    <p className="mt-0.5 text-sm text-white/85">
                      {vehicle.city} · {vehicle.year}
                    </p>
                  </div>
                </>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  {dict.home.liveSection}
                </div>
              )}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
