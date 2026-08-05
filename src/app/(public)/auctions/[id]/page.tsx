import Link from "next/link";
import { createClientOptional } from "@/lib/supabase/server";
import { bidService } from "@/services/bid-service";
import { LiveAuctionRoom } from "@/components/auction/live-auction-room";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { demoMarketplace } from "@/mock/marketplace-demo";

type Props = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

export default async function AuctionDetailPage({ params }: Props) {
  const { id } = await params;
  const client = await createClientOptional();
  let room = demoMarketplace.getAuction(id);
  if (!room && client) {
    try { room = await bidService.getRoom(client, id); } catch { room = null; }
  }

  if (!room) {
    return <Container className="py-10"><EmptyState title="المزاد غير موجود أو غير متاح"><Button asChild><Link href="/auctions">العودة للمزادات</Link></Button></EmptyState></Container>;
  }

  const isDemo = id.startsWith("demo-auction-");
  const developmentDemoMode = process.env.NODE_ENV === "development" && isDemo;

  return <Container className="pb-28 pt-5 sm:py-8"><nav aria-label="مسار التنقل" className="mb-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><Link href="/" className="hover:text-primary">الرئيسية</Link><span aria-hidden>›</span><Link href="/auctions" className="hover:text-primary">المزادات</Link><span aria-hidden>›</span><span className="line-clamp-1 font-bold text-foreground">{room.vehicle.title}</span></nav><LiveAuctionRoom initialRoom={room} isDemo={isDemo} showcase={developmentDemoMode} /></Container>;
}
