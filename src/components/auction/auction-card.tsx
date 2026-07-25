import Image from "next/image";
import Link from "next/link";
import { Clock, Gavel, MapPin } from "lucide-react";
import type { Auction, Locale } from "@/types";
import type { Dictionary } from "@/i18n/dictionaries/ar";
import { formatCountdown, formatNumber, formatSar } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { AuctionStatusBadge } from "@/components/auction/auction-status-badge";

type AuctionCardProps = {
  auction: Auction;
  dict: Dictionary;
  locale: Locale;
  className?: string;
  priority?: boolean;
};

export function AuctionCard({
  auction,
  dict,
  locale,
  className,
  priority = false,
}: AuctionCardProps) {
  const v = auction.vehicle;
  const target =
    auction.status === "upcoming" ? auction.startAt : auction.endAt;
  const timeLabel = formatCountdown(target, locale, {
    d: dict.common.time.d,
    h: dict.common.time.h,
    m: dict.common.time.m,
    ended: dict.common.time.ended,
  });
  const timePrefix =
    auction.status === "upcoming" ? dict.common.start : dict.common.ends;
  const bidAmount =
    auction.status === "upcoming" ? auction.startingBid : auction.currentBid;
  const bidLabel =
    auction.status === "upcoming"
      ? dict.common.startingBid
      : dict.common.currentBid;

  return (
    <article
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-2xl border bg-card transition-colors hover:border-primary/25",
        className,
      )}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        <Image
          src={v.imageUrl}
          alt={v.title}
          fill
          priority={priority}
          className="object-cover"
          sizes="(max-width:640px) 100vw, (max-width:1024px) 50vw, 33vw"
          quality={70}
        />
        <div className="absolute start-3 top-3 z-10">
          <AuctionStatusBadge
            status={auction.status}
            label={dict.common.status[auction.status]}
          />
        </div>
        <div className="absolute end-3 top-3 z-10 flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-xs font-semibold text-white">
          <Clock className="h-3.5 w-3.5" aria-hidden />
          <span>
            {timePrefix} {timeLabel}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <header>
          <h3 className="line-clamp-1 text-base font-bold tracking-tight">
            <Link
              href={`/auctions/${auction.id}`}
              className="rounded-sm outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
            >
              {v.title}
            </Link>
          </h3>
          <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {v.city}
            </span>
            <span aria-hidden>·</span>
            <span>{v.year}</span>
          </p>
        </header>

        <div className="mt-auto flex items-end justify-between gap-3 border-t pt-3">
          <div>
            <p className="text-[0.7rem] text-muted-foreground">{bidLabel}</p>
            <p className="text-sm font-extrabold text-primary sm:text-base">
              {formatSar(bidAmount, locale)}
            </p>
          </div>
          <div className="text-end">
            <p className="text-[0.7rem] text-muted-foreground">
              {dict.common.bids}
            </p>
            <p className="text-sm font-bold">
              {formatNumber(auction.bidCount, locale)}
            </p>
          </div>
        </div>

        <Button
          asChild
          className="w-full"
          size="sm"
          variant={auction.status === "live" ? "default" : "outline"}
        >
          <Link href={`/auctions/${auction.id}`} prefetch>
            <Gavel className="h-4 w-4" aria-hidden />
            {auction.status === "live"
              ? dict.common.placeBid
              : dict.common.details}
          </Link>
        </Button>
      </div>
    </article>
  );
}
