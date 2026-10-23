import type { Metadata } from "next";
import { createClientOptional } from "@/lib/supabase/server";
import { marketplaceService } from "@/services/marketplace-service";
import { demoMarketplace } from "@/mock/marketplace-demo";
import { MarketplaceHero } from "@/components/marketplace/marketplace-hero";
import { MarketplaceSection } from "@/components/marketplace/marketplace-section";
import { ServicesSection } from "@/components/home/services-section";
import { TrustSection } from "@/components/home/trust-section";
import { ExploreMarketplace, HomeFaq, MarketplaceStats } from "@/components/home/marketplace-discovery";
import { getServerI18n } from "@/i18n/server";
import { isShowcaseDataEnabled } from "@/lib/showcase";

export const metadata: Metadata = {
  title: "مزادات السيارات في السعودية",
  description:
    "تابع مزادات السيارات المباشرة ومعلومات السيارات المعروضة في مختلف مدن المملكة على مزاد طار.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "مزاد طار | سوق مزادات السيارات",
    description: "مزادات سيارات مباشرة وتجربة شراء موثوقة في السعودية.",
    type: "website",
    url: "/",
  },
};

export default async function HomePage() {
  const client = await createClientOptional();
  const discovery = client
    ? await marketplaceService.landing(client).catch(() => null)
    : null;
  const data = discovery ?? (isShowcaseDataEnabled()
    ? demoMarketplace.landing()
    : { all: [], live: [], endingSoon: [], featured: [], premium: [], recent: [], ended: [] });
  const primaryIds = new Set([...data.live, ...data.endingSoon].map((item) => item.id));
  const active = [...data.all].filter((item) => !primaryIds.has(item.id)).sort((a, b) => b.bidCount + b.participantCount - a.bidCount - a.participantCount).slice(0, 4);
  const discoveryIds = new Set([...primaryIds, ...active.map((item) => item.id)]);
  const newest = [...data.all].filter((item) => !discoveryIds.has(item.id)).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 4);
  const { dict } = await getServerI18n();
  return (
    <div>
      <MarketplaceHero
        highlight={data.live[0] ?? data.featured[0]}
        liveCount={data.live.length}
        totalCount={data.all.length}
      />
      <MarketplaceStats items={data.all} />
      <MarketplaceSection
        id="live-auctions"
        title="مزادات مباشرة الآن"
        eyebrow="مزادات مباشرة"
        items={data.live}
      />
      <MarketplaceSection
        id="ending-soon"
        title="مزادات تنتهي قريبًا"
        items={data.endingSoon}
        muted
      />
      <MarketplaceSection
        id="most-active"
        title="الأعلى نشاطًا"
        eyebrow="حسب عدد المزايدات والمشاركين"
        items={active}
      />
      <MarketplaceSection
        id="recent-vehicles"
        title="أحدث السيارات"
        eyebrow="أضيفت حديثًا"
        items={newest}
        muted
      />
      <ExploreMarketplace items={data.all} />
      <ServicesSection dict={dict} />
      <TrustSection dict={dict} />
      <HomeFaq />
    </div>
  );
}
