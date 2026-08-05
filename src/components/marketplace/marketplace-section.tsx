import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";
import type { MarketplaceItem } from "@/domain/marketplace";
import { Container } from "@/components/ui/container";
import { MarketplaceCard } from "@/components/marketplace/marketplace-card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

type Props = {
  id: string;
  title: string;
  eyebrow?: string;
  items: MarketplaceItem[];
  muted?: boolean;
  emptyState?: { title: string; description: string; actionLabel?: string; actionHref?: string };
};

export function MarketplaceSection({ id, title, eyebrow, items, muted = false, emptyState }: Props) {
  const empty = emptyState ?? {
    title: `ما فيه ${title} الآن`,
    description: "إذا نزلت سيارات مناسبة بتظهر هنا مباشرة.",
    actionLabel: "شوف كل المزادات",
    actionHref: "/auctions",
  };

  return (
    <section className={muted ? "border-y bg-muted/25 py-12 sm:py-16" : "py-12 sm:py-16"} aria-labelledby={id}>
      <Container>
        <div className="mb-7 flex items-end justify-between gap-4">
          <div>
            {eyebrow && <p className="mb-1 text-xs font-bold tracking-wide text-primary">{eyebrow}</p>}
            <h2 id={id} className="text-xl font-black tracking-tight sm:text-2xl">{title}</h2>
          </div>
          {items.length > 0 && <Link href="/auctions" className="inline-flex min-h-11 items-center gap-1 rounded-lg text-sm font-bold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2">شوف الكل <ArrowLeft className="h-4 w-4" /></Link>}
        </div>
        {items.length > 0 ? (
          <div className="grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item, index) => <MarketplaceCard key={item.id} item={item} priority={index === 0 && id === "live-auctions"} />)}
          </div>
        ) : (
          <EmptyState title={empty.title} description={empty.description} icon={<Search className="h-9 w-9" />} className="py-8">
            {empty.actionLabel && empty.actionHref ? <Button asChild variant="outline"><Link href={empty.actionHref}>{empty.actionLabel}</Link></Button> : null}
          </EmptyState>
        )}
      </Container>
    </section>
  );
}
