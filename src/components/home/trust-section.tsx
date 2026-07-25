import { Car, Gavel, Users } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries/ar";
import { Container } from "@/components/ui/container";
import { SectionHeader } from "@/components/home/section-header";

export function TrustSection({ dict }: { dict: Dictionary }) {
  const items = [
    { icon: Car, text: dict.home.why1 },
    { icon: Users, text: dict.home.why2 },
    { icon: Gavel, text: dict.home.why3 },
  ];

  return (
    <section
      className="border-t bg-muted/30 py-10 sm:py-12"
      aria-labelledby="home-why-title"
    >
      <Container>
        <SectionHeader id="home-why-title" title={dict.home.whyTitle} />
        <ul className="grid gap-3 sm:grid-cols-3">
          {items.map(({ icon: Icon, text }) => (
            <li
              key={text}
              className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-4"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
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
