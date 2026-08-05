import Link from "next/link";
import { getServerI18n } from "@/i18n/server";
import { Container } from "@/components/ui/container";
import { Separator } from "@/components/ui/separator";
import { BrandLogo } from "@/components/brand/brand-logo";
import { AtSign, Mail, MessageCircle, Share2, Video } from "lucide-react";
import { FooterNewsletter } from "@/components/layout/footer-newsletter";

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
        { href: "/favorites", label: dict.nav.favorites },
        { href: "/compare", label: "مقارنة السيارات" },
        { href: "/wallet", label: "المحفظة" },
        { href: "/my-bids", label: "مزايداتي" },
      ],
    },
    {
      title: dict.footer.colSupport,
      links: [
        { href: "/how-it-works", label: dict.nav.how },
        { href: "/about", label: dict.nav.about },
        { href: "/help", label: "الدعم والمساعدة" },
        { href: "/contact", label: "تواصل معنا" },
      ],
    },
  ];

  return (
    <footer className="mt-auto border-t border-border/70 bg-card" role="contentinfo">
      <div className="border-b bg-primary text-primary-foreground">
        <Container className="flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-bold">{dict.footer.bandTitle}</p>
            <p className="mt-0.5 text-sm text-primary-foreground/80">
              {dict.footer.bandSub}
            </p>
          </div>
          <Link
            href="/submit-vehicle"
            prefetch
            className="inline-flex h-11 items-center justify-center rounded-xl bg-card px-6 text-sm font-bold text-foreground shadow-md transition-all hover:-translate-y-0.5 hover:bg-card/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {dict.footer.bandCta}
          </Link>
        </Container>
      </div>

      <Container className="py-12 sm:py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          <div className="sm:col-span-2 lg:col-span-2">
            <BrandLogo variant="full" className="h-auto w-52" />
            <p className="mt-4 max-w-sm text-sm leading-6 text-muted-foreground">منصة سعودية لمزادات السيارات، تجمع معلومات السيارة والمزايدات وخطوات البيع في تجربة واضحة.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <a href="mailto:hello@mazadtar.sa" aria-label="البريد الإلكتروني" className="grid h-10 w-10 place-items-center rounded-full border border-border/70 text-muted-foreground transition-all hover:-translate-y-0.5 hover:border-primary hover:bg-primary/5 hover:text-primary"><Mail className="h-4 w-4" /></a>
              {[["إنستغرام", AtSign], ["إكس", MessageCircle], ["لينكدإن", Share2], ["يوتيوب", Video]] .map(([label, Icon]) => <span key={String(label)} role="img" aria-label={`${String(label)} — قريبًا`} title={`${String(label)} — قريبًا`} className="grid h-10 w-10 cursor-default place-items-center rounded-full border border-border/60 bg-muted/30 text-muted-foreground/65"><Icon className="h-4 w-4" /></span>)}
            </div>
            <p className="mt-4 inline-flex rounded-full bg-muted px-3 py-1.5 text-xs font-bold text-muted-foreground">تطبيق مزاد طار · قريبًا</p>
            <FooterNewsletter />
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <p className="mb-4 text-sm font-black">{col.title}</p>
              <ul className="space-y-3">
                {col.links.map((link) => (
                  <li key={`${col.title}-${link.href}`}>
                    <Link
                      href={link.href}
                      prefetch
                      className="rounded-sm text-sm text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <Separator className="my-9" />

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
            <span>الإصدار 1.0</span>
          </div>
        </div>
      </Container>
    </footer>
  );
}
