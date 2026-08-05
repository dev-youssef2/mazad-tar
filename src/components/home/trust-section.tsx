import { BadgeCheck, ClipboardCheck, Gavel, Headphones, LayoutDashboard, ScanSearch } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries/ar";
import { Container } from "@/components/ui/container";
import { SectionHeader } from "@/components/home/section-header";

export function TrustSection({ dict }: { dict: Dictionary }) {
  const items = [
    { icon: BadgeCheck, text: "شفافية كاملة" },
    { icon: Gavel, text: "مزادات مباشرة" },
    { icon: ClipboardCheck, text: "تقارير واضحة" },
    { icon: ScanSearch, text: "توثيق السيارات" },
    { icon: Headphones, text: "دعم مستمر" },
    { icon: LayoutDashboard, text: "واجهة سهلة" },
  ];

  return (
    <section
      className="border-t bg-muted/25 py-12 sm:py-16"
      aria-labelledby="home-why-title"
    >
      <Container>
        <SectionHeader id="home-why-title" title={dict.home.whyTitle} />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(({ icon: Icon, text }) => (
            <li
              key={text}
              className="group flex items-center gap-4 rounded-2xl border border-border/70 bg-card px-5 py-5 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-primary/25 hover:shadow-card-hover"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <p className="text-sm font-bold leading-snug">{text}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
