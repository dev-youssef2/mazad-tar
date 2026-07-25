import Link from "next/link";
import { Gavel } from "lucide-react";
import { getServerI18n } from "@/i18n/server";
import { Container } from "@/components/ui/container";
import { Separator } from "@/components/ui/separator";

export async function SiteFooter() {
  const { dict } = await getServerI18n();
  const year = new Date().getFullYear();

  const columns = [
    {
      title: dict.footer.colExplore,
      links: [
        { href: "/auctions", label: dict.nav.auctions },
        { href: "/submit-vehicle", label: dict.nav.submit },
        { href: "/how-it-works", label: dict.nav.how },
      ],
    },
    {
      title: dict.footer.colAccount,
      links: [
        { href: "/wallet", label: dict.nav.wallet },
        { href: "/my-bids", label: dict.nav.myBids },
        { href: "/dashboard", label: dict.nav.dashboard },
      ],
    },
    {
      title: dict.footer.colSupport,
      links: [
        { href: "/help", label: dict.nav.help },
        { href: "/contact", label: dict.nav.contact },
        { href: "/about", label: dict.nav.about },
      ],
    },
  ];

  return (
    <footer className="mt-auto border-t bg-card" role="contentinfo">
      <div className="border-b bg-primary text-primary-foreground">
        <Container className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-bold">{dict.footer.bandTitle}</p>
            <p className="mt-0.5 text-sm text-primary-foreground/80">
              {dict.footer.bandSub}
            </p>
          </div>
          <Link
            href="/submit-vehicle"
            prefetch
            className="inline-flex h-10 items-center justify-center rounded-lg bg-card px-5 text-sm font-bold text-foreground transition hover:bg-card/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {dict.footer.bandCta}
          </Link>
        </Container>
      </div>

      <Container className="py-10">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
          <div className="sm:col-span-2 lg:col-span-2">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Gavel className="h-4 w-4" aria-hidden />
              </span>
              <div>
                <p className="font-black text-primary">{dict.brand}</p>
                <p className="text-xs text-muted-foreground">{dict.tagline}</p>
              </div>
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <p className="mb-3 text-sm font-bold">{col.title}</p>
              <ul className="space-y-2">
                {col.links.map((link) => (
                  <li key={`${col.title}-${link.href}`}>
                    <Link
                      href={link.href}
                      prefetch
                      className="text-sm text-muted-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <Separator className="my-8" />

        <div className="flex flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {dict.brand}. {dict.footer.rights}
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <Link href="/privacy" prefetch className="hover:text-primary">
              {dict.footer.privacy}
            </Link>
            <Link href="/terms" prefetch className="hover:text-primary">
              {dict.footer.terms}
            </Link>
            <span>{dict.footer.note}</span>
          </div>
        </div>
      </Container>
    </footer>
  );
}
