import Image from "next/image";
import Link from "next/link";
import { MapPin } from "lucide-react";
import type { Vehicle } from "@/types";
import type { Dictionary } from "@/i18n/dictionaries/ar";
import { Container } from "@/components/ui/container";
import { SectionHeader } from "@/components/home/section-header";

type FeaturedVehiclesSectionProps = {
  vehicles: Vehicle[];
  dict: Dictionary;
  dir: "rtl" | "ltr";
};

export function FeaturedVehiclesSection({
  vehicles,
  dict,
  dir,
}: FeaturedVehiclesSectionProps) {
  if (vehicles.length === 0) return null;

  return (
    <section
      className="border-t py-10 sm:py-12"
      aria-labelledby="home-vehicles-title"
    >
      <Container>
        <SectionHeader
          id="home-vehicles-title"
          title={dict.home.featuredSection}
          href="/auctions"
          linkLabel={dict.common.viewAll}
          dir={dir}
        />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {vehicles.map((v) => (
            <li key={v.id}>
              <Link
                href="/auctions"
                prefetch
                className="group flex h-full flex-col overflow-hidden rounded-2xl border bg-card transition-colors hover:border-primary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="relative aspect-[4/3] bg-muted">
                  <Image
                    src={v.imageUrl}
                    alt={v.title}
                    fill
                    className="object-cover"
                    sizes="(max-width:640px) 100vw, (max-width:1024px) 50vw, 25vw"
                    quality={65}
                  />
                </div>
                <div className="p-3.5">
                  <p className="line-clamp-1 text-sm font-bold">{v.title}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5" aria-hidden />
                    {v.city}
                    <span aria-hidden>·</span>
                    {v.year}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
