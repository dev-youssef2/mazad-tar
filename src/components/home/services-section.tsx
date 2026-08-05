import Link from "next/link";
import {
  BookOpen,
  CarFront,
  CircleHelp,
  Gavel,
  ListOrdered,
  Wallet,
} from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries/ar";
import { Container } from "@/components/ui/container";
import { SectionHeader } from "@/components/home/section-header";

const SHORTCUTS = [
  { href: "/auctions", icon: Gavel, key: "svcAuctions" as const },
  { href: "/submit-vehicle", icon: CarFront, key: "svcSubmit" as const },
  { href: "/wallet", icon: Wallet, key: "svcWallet" as const },
  { href: "/my-bids", icon: ListOrdered, key: "svcMyBids" as const },
  { href: "/how-it-works", icon: BookOpen, key: "svcHow" as const },
  { href: "/help", icon: CircleHelp, key: "svcHelp" as const },
];

export function ServicesSection({ dict }: { dict: Dictionary }) {
  return (
    <section className="py-12 sm:py-16" aria-labelledby="home-services-title">
      <Container>
        <SectionHeader
          id="home-services-title"
          title={dict.home.servicesTitle}
        />
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-6">
          {SHORTCUTS.map(({ href, icon: Icon, key }) => (
            <li key={key}>
              <Link
                href={href}
                prefetch
                className="group flex min-h-36 flex-col items-center justify-center gap-3 rounded-2xl border border-border/70 bg-card px-3 py-6 text-center shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary transition-all duration-300 group-hover:bg-primary group-hover:text-primary-foreground">
                  <Icon className="h-6 w-6" aria-hidden />
                </span>
                <span className="text-sm font-bold">{dict.home[key]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
