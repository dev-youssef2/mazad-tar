import { mockAuctions } from "@/mock/auctions";
import { mockVehicles } from "@/mock/vehicles";
import { getServerI18n } from "@/i18n/server";
import { AuctionCard } from "@/components/auction/auction-card";
import { Container } from "@/components/ui/container";
import { HeroSection } from "@/components/home/hero-section";
import { SectionHeader } from "@/components/home/section-header";
import { FeaturedVehiclesSection } from "@/components/home/featured-vehicles-section";
import { ServicesSection } from "@/components/home/services-section";
import { TrustSection } from "@/components/home/trust-section";

export default async function HomePage() {
  const { dict, dir, locale } = await getServerI18n();
  const live = mockAuctions.filter((a) => a.status === "live");
  const upcoming = mockAuctions.filter((a) => a.status === "upcoming");
  const featuredVehicles = mockVehicles.slice(0, 4);

  return (
    <div>
      <HeroSection
        dict={dict}
        locale={locale}
        dir={dir}
        liveCount={live.length}
        highlight={live[0] ?? upcoming[0]}
      />

      <section className="py-10 sm:py-12" aria-labelledby="home-live-title">
        <Container>
          <SectionHeader
            id="home-live-title"
            title={dict.home.liveSection}
            href="/auctions"
            linkLabel={dict.common.viewAll}
            dir={dir}
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {live.map((auction, i) => (
              <AuctionCard
                key={auction.id}
                auction={auction}
                dict={dict}
                locale={locale}
                priority={i === 0}
              />
            ))}
          </div>
        </Container>
      </section>

      <section
        className="border-t bg-muted/20 py-10 sm:py-12"
        aria-labelledby="home-upcoming-title"
      >
        <Container>
          <SectionHeader
            id="home-upcoming-title"
            title={dict.home.upcomingSection}
            href="/auctions"
            linkLabel={dict.common.viewAll}
            dir={dir}
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {upcoming.map((auction) => (
              <AuctionCard
                key={auction.id}
                auction={auction}
                dict={dict}
                locale={locale}
              />
            ))}
          </div>
        </Container>
      </section>

      <FeaturedVehiclesSection
        vehicles={featuredVehicles}
        dict={dict}
        dir={dir}
      />
      <ServicesSection dict={dict} />
      <TrustSection dict={dict} />
    </div>
  );
}
