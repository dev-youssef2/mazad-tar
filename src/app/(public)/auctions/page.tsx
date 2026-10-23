import type { Metadata } from "next";
import { createClientOptional } from "@/lib/supabase/server";
import { parseMarketplaceFilters, type MarketplaceResult } from "@/domain/marketplace";
import { marketplaceService } from "@/services/marketplace-service";
import { MarketplaceExplorer } from "@/components/marketplace/marketplace-explorer";
import { Container } from "@/components/ui/container";
import { demoMarketplace } from "@/mock/marketplace-demo";
import { isShowcaseDataEnabled } from "@/lib/showcase";

export const metadata: Metadata = {
  title: "مزادات السيارات",
  description:
    "تصفح مزادات السيارات حسب الماركة والمزايدة الحالية والمدينة وحالة المزاد في المملكة.",
  alternates: { canonical: "/auctions" },
  openGraph: {
    title: "مزادات السيارات | مزاد طار",
    description: "ابحث في مزادات السيارات المباشرة والقادمة.",
    url: "/auctions",
    type: "website",
  },
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AuctionsPage({ searchParams }: Props) {
  const filters = parseMarketplaceFilters(await searchParams);
  const client = await createClientOptional();
  let initialError = false;
  const empty: MarketplaceResult = { items: [], total: 0, page: filters.page, pageSize: filters.pageSize, hasMore: false, suggestions: [] };
  let result: MarketplaceResult = empty;
  if (client) {
    try {
      result = await marketplaceService.list(client, filters);
    } catch {
      initialError = true;
    }
  } else {
    initialError = true;
  }
  if (initialError && isShowcaseDataEnabled()) {
    result = demoMarketplace.list(filters);
    initialError = false;
  }
  const liveCount = result.items.filter((item) => item.status === "live").length;
  const cityCount = new Set(result.items.map((item) => item.city)).size;
  const today = new Date().toDateString();
  const endingToday = result.items.filter((item) => new Date(item.endsAt).toDateString() === today).length;
  return (
    <>
      <header className="surface-brand overflow-hidden text-white">
        <Container className="relative py-8 sm:py-10">
          <div
            className="absolute -end-20 -top-28 h-72 w-72 rounded-full bg-white/10 blur-3xl"
            aria-hidden
          />
          <p className="text-xs font-bold tracking-wide text-white/70">
            سوق مزاد طار
          </p>
          <h1 className="mt-2 max-w-2xl text-3xl font-black tracking-tight sm:text-4xl">
            مزادات السيارات في المملكة
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-white/75">
            حدد ميزانيتك، راجع معلومات السيارة، وادخل المزاد المناسب لك.
          </p>
          <div className="mt-6 grid max-w-3xl grid-cols-2 gap-2 text-xs font-bold sm:grid-cols-4">
            {[['مزادات مباشرة',liveCount],['سيارة معروضة',result.total],['مدن في النتائج',cityCount],['تنتهي اليوم',endingToday]].map(([label,value])=><div key={label as string} className="rounded-xl border border-white/10 bg-white/10 px-3 py-2.5 backdrop-blur"><strong className="block text-lg text-white">{Number(value).toLocaleString('ar-SA')}</strong><span className="text-white/70">{label as string}</span></div>)}
          </div>
        </Container>
      </header>
      <Container className="py-6 sm:py-8">
        <MarketplaceExplorer
          initial={result}
          filters={filters}
          availableItems={result.items}
          initialError={initialError}
        />
      </Container>
    </>
  );
}
