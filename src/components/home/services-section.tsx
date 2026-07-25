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
    <section className="py-10 sm:py-12" aria-labelledby="home-services-title">
      <Container>
        <SectionHeader
          id="home-services-title"
          title={dict.home.servicesTitle}
        />
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {SHORTCUTS.map(({ href, icon: Icon, key }) => (
            <li key={key}>
              <Link
                href={href}
                prefetch
                className="flex flex-col items-center gap-2.5 rounded-2xl border bg-card px-3 py-5 text-center transition-colors hover:border-primary/30 hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                  <Icon className="h-5 w-5" aria-hidden />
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
