import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Eye, MapPin } from "lucide-react";
import { getAuctionById, mockBids } from "@/mock/auctions";
import { getServerI18n } from "@/i18n/server";
import { formatSar } from "@/lib/format";
import { AuctionStatusBadge } from "@/components/auction/auction-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";

type Props = { params: Promise<{ id: string }> };

export default async function AuctionDetailPage({ params }: Props) {
  const { id } = await params;
  const auction = getAuctionById(id);
  const { dict, locale, dir } = await getServerI18n();

  if (!auction) {
    return (
      <Container className="py-10">
        <EmptyState
          title={locale === "ar" ? "المزاد غير موجود" : "Auction not found"}
        >
          <Button asChild>
            <Link href="/auctions">{dict.nav.auctions}</Link>
          </Button>
        </EmptyState>
      </Container>
    );
  }

  const bids = mockBids.filter((b) => b.auctionId === auction.id);
  const v = auction.vehicle;

  return (
    <Container className="py-10">
      <Button asChild variant="ghost" className="mb-4 px-0">
        <Link href="/auctions">
          <ArrowRight className={dir === "ltr" ? "rotate-180" : undefined} />
          {dict.common.back}
        </Link>
      </Button>

      <div className="grid gap-8 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <div className="relative aspect-[16/10] overflow-hidden rounded-xl border bg-muted">
            <Image
              src={v.imageUrl}
              alt={v.title}
              fill
              priority
              className="object-cover"
              sizes="(max-width:1024px) 100vw, 60vw"
              quality={72}
            />
            <div className="absolute start-3 top-3">
              <AuctionStatusBadge
                status={auction.status}
                label={dict.common.status[auction.status]}
              />
            </div>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>{v.title}</CardTitle>
              <p className="flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="h-4 w-4" />
                {v.city} · {v.year} · {v.mileageKm.toLocaleString()} km ·{" "}
                {dict.common.condition[v.condition]}
              </p>
            </CardHeader>
            <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
              <p>{v.description}</p>
              <p>
                {locale === "ar" ? "المالك" : "Owner"}: {v.ownerName} (
                {v.ownerType})
              </p>
              <Badge variant="muted">{dict.common.mockOnly}</Badge>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <Card className="border-primary/20">
            <CardHeader>
              <CardTitle className="text-base">
                {dict.pages.auctionDetail}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-xs text-muted-foreground">
                  {dict.common.currentBid}
                </p>
                <p className="text-3xl font-black text-primary">
                  {formatSar(auction.currentBid, locale)}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg bg-secondary p-3">
                  <p className="text-xs text-muted-foreground">
                    {dict.common.startingBid}
                  </p>
                  <p className="font-extrabold">
                    {formatSar(auction.startingBid, locale)}
                  </p>
                </div>
                <div className="rounded-lg bg-secondary p-3">
                  <p className="text-xs text-muted-foreground">
                    {dict.common.deposit}
                  </p>
                  <p className="font-extrabold">
                    {formatSar(auction.depositRequired, locale)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Eye className="h-4 w-4" />
                {auction.viewers} {dict.common.viewers} · {auction.bidCount}{" "}
                {dict.common.bids}
              </div>
              <Button className="w-full" size="lg" disabled>
                {dict.common.placeBid} — Phase 2+
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {locale === "ar" ? "آخر المزايدات" : "Recent bids"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {bids.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {locale === "ar" ? "لا مزايدات بعد" : "No bids yet"}
                </p>
              ) : (
                bids.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
                  >
                    <span className="text-muted-foreground">{b.bidderName}</span>
                    <span className="font-extrabold">
                      {formatSar(b.amount, locale)}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </Container>
  );
}
