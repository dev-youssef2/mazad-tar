import { mockAuctions } from "@/mock/auctions";
import { getServerI18n } from "@/i18n/server";
import { AuctionCard } from "@/components/auction/auction-card";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { AuctionTabs } from "@/components/auction/auction-tabs";

export default async function AuctionsPage() {
  const { dict, locale } = await getServerI18n();
  const live = mockAuctions.filter((a) => a.status === "live");
  const upcoming = mockAuctions.filter((a) => a.status === "upcoming");
  const ended = mockAuctions.filter((a) => a.status === "ended");

  return (
    <Container className="py-10">
      <PageHeader
        title={dict.pages.auctionsTitle}
        description={dict.pages.auctionsSub}
      />
      <Badge variant="muted" className="mb-6">
        {dict.common.mockOnly}
      </Badge>
      <AuctionTabs
        labels={{
          live: `${dict.common.status.live} (${live.length})`,
          upcoming: `${dict.common.status.upcoming} (${upcoming.length})`,
          ended: `${dict.common.status.ended} (${ended.length})`,
        }}
        panels={{
          live: (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {live.map((a) => (
                <AuctionCard
                  key={a.id}
                  auction={a}
                  dict={dict}
                  locale={locale}
                />
              ))}
            </div>
          ),
          upcoming: (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {upcoming.map((a) => (
                <AuctionCard
                  key={a.id}
                  auction={a}
                  dict={dict}
                  locale={locale}
                />
              ))}
            </div>
          ),
          ended: (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {ended.map((a) => (
                <AuctionCard
                  key={a.id}
                  auction={a}
                  dict={dict}
                  locale={locale}
                />
              ))}
            </div>
          ),
        }}
      />
    </Container>
  );
}
